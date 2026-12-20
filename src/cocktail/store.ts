import { changeBarSnapshot } from "../lib/offline-cellar";
import { barSync } from "../lib/offline-sync";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  cellarIngredient,
  ingredientData,
  storedRecipe,
  ingredientResearch,
} from "./contracts";

type Row = Database["public"]["Tables"]["cocktail_entries"]["Row"];
type Change = {
  kind: "ingredient" | "recipe" | "delete";
  id: string;
  revision: number;
  data?: unknown;
  image?: string | null;
};
const conflict = "This entry has changed. Reopen your bar and try again.";

export function cocktailStore(
  client: SupabaseClient<Database>,
  userId: string,
) {
  const photos = client.storage.from("cocktail-photos");
  const paths = new Map<string, string>();
  const signed = new Map<string, { url: string; expires: number }>();
  const own = (path: string | null): path is string =>
    !!path && path.startsWith(userId + "/");
  const parse = (kind: string, data: unknown) => {
    const result = (
      kind === "ingredient" ? ingredientData : storedRecipe
    ).safeParse(data);
    if (!result.success)
      throw Error(
        "Check the name, ingredients, measures and other fields before saving.",
      );
    return result.data;
  };
  async function present(rows: Row[]) {
    const missing = rows
      .map((row) => row.photo_path)
      .filter(own)
      .filter((path) => (signed.get(path)?.expires ?? 0) <= Date.now());
    if (missing.length) {
      const { data } = await photos.createSignedUrls(missing, 3600);
      for (const item of data ?? [])
        if (item.path && item.signedUrl)
          signed.set(item.path, {
            url: item.signedUrl,
            expires: Date.now() + 3000000,
          });
    }
    return rows.map((row) => {
      const path = row.photo_path;
      if (own(path)) paths.set(row.id, path);
      else paths.delete(row.id);
      return {
        ...parse(row.kind, row.payload),
        id: row.id,
        kind: row.kind,
        revision: row.revision,
        photo: path ? signed.get(path)?.url : undefined,
      };
    });
  }
  async function list() {
    try {
      return await present(await barSync.load(client, userId));
    } catch {
      throw Error(
        "Couldn’t load your bar. Check your connection and try again.",
      );
    }
  }
  async function discard(path: string) {
    signed.delete(path);
    await photos.remove([path]).catch(() => undefined);
  }
  async function change(op: Change) {
    const old = paths.get(op.id);
    if (op.kind === "delete") {
      const { data, error } = await client
        .from("cocktail_entries")
        .delete()
        .eq("user_id", userId)
        .eq("id", op.id)
        .eq("revision", op.revision)
        .select("id")
        .maybeSingle();
      if (error) throw Error("Couldn’t delete this entry. Try again.");
      if (!data) throw Error(conflict);
      barSync.invalidate(userId);
      await changeBarSnapshot(userId, op.id);
      if (old) await discard(old);
      paths.delete(op.id);
      return { id: op.id };
    }
    const payload: Json = parse(op.kind, op.data);
    let replacement: string | undefined;
    if (op.image) {
      const jpg = await (await fetch(op.image)).blob();
      if (jpg.type !== "image/jpeg" || jpg.size > 2097152)
        throw Error("Choose a smaller photo.");
      replacement = userId + "/" + crypto.randomUUID() + ".jpg";
      const { error } = await photos.upload(replacement, jpg, {
        contentType: "image/jpeg",
        upsert: false,
      });
      if (error)
        throw Error(
          "Couldn’t upload your photo. Try again or remove it to save without a photo.",
        );
    }
    const fields = {
      payload,
      revision: op.revision + 1,
      updated_at: new Date().toISOString(),
      ...(op.image !== undefined ? { photo_path: replacement ?? null } : {}),
    };
    // Omit photo_path on stock toggles, so they can never remove a bottle's photo.
    const request = op.revision
      ? client
          .from("cocktail_entries")
          .update(fields)
          .eq("user_id", userId)
          .eq("id", op.id)
          .eq("kind", op.kind)
          .eq("revision", op.revision)
      : client
          .from("cocktail_entries")
          .insert({ ...fields, user_id: userId, kind: op.kind, id: op.id });
    const { data, error } = await request.select("*").maybeSingle();
    if (error || !data) {
      if (replacement && (!error || error.code)) await discard(replacement);
      throw Error(
        error
          ? "Couldn’t save this entry. Check your connection and try again."
          : conflict,
      );
    }
    barSync.invalidate(userId);
    await changeBarSnapshot(userId, data);
    if (old && data.photo_path !== old) await discard(old);
    return (await present([data]))[0];
  }
  // Background metadata never touches the photo path, the inventory order or
  // the user edit revision. A rename, deletion or simultaneous edit wins.
  async function saveResearch(
    item: { id: string; revision: number },
    found: unknown,
  ) {
    const saved = ingredientData.parse(item);
    const result = ingredientResearch.parse(found);
    if (saved.research && (!result.thumbnail || saved.research.thumbnail))
      return false;
    const research = saved.research
      ? { ...saved.research, thumbnail: result.thumbnail }
      : result;
    return saveMetadata(item, saved, { ...saved, research });
  }

  async function saveCutout(
    item: { id: string; revision: number },
    preview: string,
  ) {
    const saved = ingredientData.parse(item);
    const path = paths.get(item.id);
    if (
      !path ||
      !own(path) ||
      saved.cleanThumb ||
      saved.photoMode === "scan" ||
      saved.photoMode === "clean"
    )
      return false;
    const payload = ingredientData.parse({ ...saved, cleanThumb: preview });
    if (!payload.cleanThumb) return false;
    return saveMetadata(item, saved, payload, path);
  }

  // A background task may only fill in a missing field. Check for
  // simultaneous catalog or cutout writes in other tabs as well as edits.
  async function saveMetadata(
    item: { id: string; revision: number },
    saved: ReturnType<typeof ingredientData.parse>,
    payload: ReturnType<typeof ingredientData.parse>,
    path?: string,
  ) {
    let update = client
      .from("cocktail_entries")
      .update({ payload })
      .eq("user_id", userId)
      .eq("kind", "ingredient")
      .eq("id", item.id)
      .eq("revision", item.revision);
    if (path) update = update.eq("photo_path", path);
    if (!saved.cleanThumb) update = update.is("payload->cleanThumb", null);
    if (!saved.research?.thumbnail)
      update = update.is(
        saved.research ? "payload->research->thumbnail" : "payload->research",
        null,
      );
    const { data, error } = await update.select("*").maybeSingle();
    if (!error && data) {
      barSync.invalidate(userId);
      await changeBarSnapshot(userId, data);
    }
    return !error && !!data;
  }
  async function wines() {
    const items = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client
        .from("wines")
        .select("wine_name,producer,vintage_year,appellation,region,wine_type")
        .eq("user_id", userId)
        .gt("current_stock", 0)
        .is("archived_at", null)
        .order("wine_name")
        .order("id")
        .range(offset, offset + 499);
      if (error)
        throw Error(
          "Couldn’t load the cellar. Try again or add an ingredient manually.",
        );
      items.push(...data.map(cellarIngredient));
      if (data.length < 500) return items;
    }
  }
  // Original cards are never bundled with public assets or committed to the client.
  async function catalog() {
    const { data, error } = await client
      .from("cocktail_catalog")
      .select("id,recipe,drink_png")
      .order("id");
    if (error) throw Error("Couldn’t load the original collection.");
    return data.map((row) => ({
      ...(row.recipe as object),
      id: row.id,
      drink: "data:image/png;base64," + row.drink_png,
    }));
  }
  async function card(id: number) {
    const { data, error } = await client
      .from("cocktail_catalog")
      .select("card_png")
      .eq("id", id)
      .single();
    if (error || !data?.card_png?.startsWith("iVBOR"))
      throw Error("Couldn’t open this card. Try again.");
    return "data:image/png;base64," + data.card_png;
  }
  return {
    userId,
    list,
    change,
    wines,
    catalog,
    card,
    saveResearch,
    saveCutout,
  };
}
