import { z } from "zod";
import { cocktailDBInput, type CocktailDBRequest } from "./contracts";

const origin = "https://cocktaildb.com";
type Section = "recipes" | "spirits" | "brands";
type Link = { section: Section; slug: string; name: string };

// Parse text and numeric entities only. Never execute or return remote markup.
function plain(value: string) {
  const entities: Record<string, string> = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
    rsquo: "’",
    ndash: "–",
  };
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (text, token: string) => {
      if (!token.startsWith("#")) return entities[token] ?? text;
      const code = Number(token.slice(1).replace(/^x/i, "0x"));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function links(html: string, section: Section) {
  const result: Link[] = [];
  // Only cards and directory tags, never menus, recommendations or footer links.
  for (const [, attrs, title] of html.matchAll(
    /<a\b([^>]*)>([^<]{1,220})<\/a>/gi,
  )) {
    const path = attrs.match(
      /\bhref="\/(recipes|spirits|brands)\/([a-z0-9-]+)\/"/,
    );
    if (
      path?.[1] !== section ||
      !attrs.includes(
        section === "recipes" ? 'class="link"' : 'class="tag-link"',
      )
    )
      continue;
    const name = plain(title);
    const id = cocktailDBInput.safeParse({ section, slug: path[2] });
    if (id.success && name && name.length <= 100)
      result.push({ section, slug: path[2], name });
  }
  if (!result.length) throw new Error("Cocktail DB listing unavailable");
  return result;
}

const measures = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(100),
      quantity: z.number().finite().nonnegative().max(10000),
      measure: z.string().trim().max(50),
    }),
  )
  .min(1)
  .max(32);

function details(html: string, ref: Link) {
  // The same structured measurements power the site's serving-size selector.
  const raw = html.match(
    /window\.cocktailDB\.canonicalIngredients\s*=\s*(\[[^\r\n]*?\])\s*;/,
  )?.[1];
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const ingredients = measures.safeParse(parsed);
  if (!ingredients.success) return null;
  const steps = Array.from(
    html.matchAll(
      /<li class="instructions-list-item">\s*(?:<span class="step">[^<]*<\/span>)?([\s\S]*?)<\/li>/g,
    ),
    (m) => plain(m[1]),
  ).filter(Boolean);
  if (!steps.length || steps.join("\n").length > 3000) return null;
  const glass = plain(
    html.match(
      /class="glassware-header-text[^"]*"[\s\S]{0,1800}?<div class="name-text">([^<]+)<\/div>/,
    )?.[1] ?? "",
  );
  return { ...ref, ingredients: ingredients.data, steps, glass };
}

async function readPage(path: string) {
  const response = await fetch(origin + path, {
    headers: { accept: "text/html" },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.startsWith("text/html")
  )
    throw new Error("Cocktail DB unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0,
    text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > 512 * 1024) {
      await reader.cancel();
      throw new Error("Cocktail DB response too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

export function catalogue(load = readPage) {
  // Retry a transient timeout once. Malformed pages and rejected paths
  // must never generate a second request.
  async function read(path: string) {
    try {
      return await load(path);
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "TimeoutError")
        throw error;
      return load(path);
    }
  }
  // Share recent public directory reads, including in-flight requests. Never
  // cache a user's search, bar, account or the HTML of a recipe.
  const lists = new Map<string, { until: number; value: Promise<Link[]> }>();
  async function list(path: string, section: Section) {
    const cached = lists.get(path);
    if (cached && cached.until > Date.now()) return cached.value;
    const value = (async () => {
      const first = await read(path);
      const pages = new Set<number>();
      for (const [, page] of first.matchAll(/href="[^"]*\/page\/(\d+)\/"/g)) {
        const index = Number(page);
        if (
          index >= 2 &&
          index <= 8 &&
          first.includes('href="' + path + "page/" + index + '/"')
        )
          pages.add(index);
      }
      const rest = await Promise.all(
        [...pages]
          .sort((a, b) => a - b)
          .map((p) => read(path + "page/" + p + "/")),
      );
      const items = [first, ...rest].flatMap((html) => links(html, section));
      return [...new Map(items.map((item) => [item.slug, item])).values()];
    })();
    if (lists.size >= 96) lists.delete(lists.keys().next().value!);
    lists.set(path, { until: Date.now() + 30 * 60 * 1000, value });
    try {
      return await value;
    } catch (error) {
      lists.delete(path);
      throw error;
    }
  }
  return async (request: CocktailDBRequest) => {
    const input = cocktailDBInput.parse(request);
    if (input.section === "index") {
      const sections = await Promise.allSettled(
        (["recipes", "spirits", "brands"] as const).map((s) =>
          list("/" + s + "/", s),
        ),
      );
      const entries = sections.flatMap((s) =>
        s.status === "fulfilled" ? s.value : [],
      );
      if (!entries.length) throw new Error("Cocktail DB unavailable");
      return {
        entries,
        partial: sections.some((s) => s.status === "rejected"),
      };
    }
    const { section, slug } = input;
    const directory = await list("/" + section + "/", section);
    const ref = directory.find((entry) => entry.slug === slug);
    if (!ref) throw new Error("Unknown Cocktail DB item");
    const path = "/" + section + "/" + ref.slug + "/";
    if (section === "recipes")
      return { recipe: details(await read(path), ref) };
    return { entries: await list(path, "recipes") };
  };
}

export const readCatalogue = catalogue();
