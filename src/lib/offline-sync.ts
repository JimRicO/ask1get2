import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  saveBarSnapshot,
  saveCatalog,
  saveCellarSnapshot,
  type CachedWine,
  type Entry,
} from "./offline-cellar";

type Client = SupabaseClient<Database>;

// Share loads between the foreground screen and initial offline preparation.
// Re-read if a successful edit landed while we were walking the pages.
function loader<T>(
  fetchRows: (client: Client, userId: string) => Promise<T[]>,
  persist: (userId: string, rows: T[]) => Promise<unknown>,
) {
  const pending = new Map<string, Promise<T[]>>();
  const changed = new Set<string>();
  function load(client: Client, userId: string) {
    const current = pending.get(userId);
    if (current) return current;
    const task = async () => {
      for (;;) {
        changed.delete(userId);
        const rows = await fetchRows(client, userId);
        if (changed.has(userId)) continue;
        await persist(userId, rows);
        if (!changed.has(userId)) return rows;
      }
    };
    const result = task().finally(() => {
      pending.delete(userId);
      changed.delete(userId);
    });
    pending.set(userId, result);
    return result;
  }
  return {
    load,
    invalidate(userId: string) {
      if (pending.has(userId)) changed.add(userId);
    },
  };
}

export async function pages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await fetchPage(offset, offset + 499);
    if (error || !data) throw error || Error("Offline copy incomplete");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export const cellarSync = loader<CachedWine>(
  (client, userId) =>
    pages((from, to) =>
      client
        .from("wines")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  saveCellarSnapshot,
);

export const barSync = loader<Entry>(
  (client, userId) =>
    pages((from, to) =>
      client
        .from("cocktail_entries")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  saveBarSnapshot,
);

// Only the signed-in catalog's text is needed for favorites. Never request images for offline use.
export async function syncLibrary(client: Client, userId: string) {
  const results = await Promise.allSettled([
    cellarSync.load(client, userId),
    barSync.load(client, userId),
    (async () => {
      const { data, error } = await client
        .from("cocktail_catalog")
        .select("id,recipe")
        .order("id");
      if (!error && data) await saveCatalog(userId, data);
    })(),
  ]);
  return results[0].status === "fulfilled" && results[1].status === "fulfilled";
}
