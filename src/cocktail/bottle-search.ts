import { z } from "zod";

// Fixed public product catalogs. An image and its product page must be from
// the same catalog. Neither the AI response nor a user supplies a fetch URL.
const catalogs = [
  { origin: "https://mrliquor.com.au", path: "/s/files/1/0224/6554/4272/" },
  { origin: "https://mothercityliquor.co.za", path: "/s/files/1/3026/9496/" },
  {
    origin: "https://www.drydockliquor.co.za",
    path: "/s/files/1/0052/3966/8834/",
  },
] as const;
const photoPath = /^(?:products|files)\/[a-z0-9_%.+~-]+\.(?:png|jpe?g|webp)$/i;
const pagePath = /^\/products\/[a-z0-9-]+$/i;

export const productPhoto = z
  .object({
    url: z.string().max(1000),
    source: z.string().max(1000),
    title: z.string().trim().min(1).max(160),
  })
  .refine(({ url, source }) => {
    try {
      const img = new URL(url),
        page = new URL(source);
      const catalog = catalogs.find(({ origin }) => page.origin === origin);
      return (
        !!catalog &&
        !page.username &&
        !page.password &&
        !img.username &&
        !img.password &&
        pagePath.test(page.pathname) &&
        img.origin === "https://cdn.shopify.com" &&
        img.pathname.startsWith(catalog.path) &&
        photoPath.test(img.pathname.slice(catalog.path.length)) &&
        !/%(?:2f|5c|2e|00)/i.test(img.pathname) &&
        !page.search &&
        !page.hash &&
        !img.hash &&
        [...img.searchParams.entries()].every(
          ([key, value]) => ["v", "width"].includes(key) && /^\d+$/.test(value),
        )
      );
    } catch {
      return false;
    }
  });
export type ProductPhoto = z.infer<typeof productPhoto>;

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:ml|cl|l|lt|oz)\b/g, "")
    .replace(/\bwhisky\b/g, "whiskey")
    .replace(/\brhum\b/g, "rum")
    .replace(/\bliqueur de\b/g, "liqueur")
    .replace(/\begg\s+nog\b/g, "eggnog")
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const same = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join(" ") === [...b].sort().join(" ");

// Word order and bottle volume vary, but every variant word must match.
export function matchProduct(
  results: unknown,
  query: string,
  label?: string,
  origin: string = catalogs[0].origin,
) {
  const items = z.array(z.unknown()).safeParse(results);
  const requested = words(query),
    brand = words(label ?? "");
  if (!items.success || !requested.length) return null;
  const schema = z.object({
    title: z.string(),
    image: z.string(),
    url: z.string(),
  });
  for (const entry of items.data) {
    const item = schema.safeParse(entry);
    if (!item.success) continue;
    const { title, image, url } = item.data;
    const product = words(title);
    if (!same(requested, product) && !(brand.length && same(brand, product)))
      continue;
    try {
      const src = new URL(image);
      const page = new URL(url, origin);
      if (page.origin !== origin) continue;
      const version = src.searchParams.get("v");
      src.search = "";
      if (version && /^\d+$/.test(version)) src.searchParams.set("v", version);
      src.searchParams.set("width", "260");
      page.search = "";
      const photo = productPhoto.safeParse({
        url: src.href,
        source: page.href,
        title,
      });
      if (photo.success) return photo.data;
    } catch {
      /* Invalid catalog results do not prevent text research. */
    }
  }
  return null;
}

async function searchCatalog(
  origin: string,
  query: string,
  label: string | undefined,
  signal: AbortSignal,
) {
  const url = new URL("/search/suggest.json", origin);
  url.searchParams.set("q", query);
  url.searchParams.set("resources[type]", "product");
  url.searchParams.set("resources[limit]", "8");
  try {
    const result = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal,
    });
    if (!result.ok) return null;
    const body = (await result.json()) as {
      resources?: { results?: { products?: unknown } };
    };
    return matchProduct(
      body?.resources?.results?.products,
      query,
      label,
      origin,
    );
  } catch {
    return null;
  }
}

export async function findBottle(query: string, label?: string) {
  if (query.length < 3) return null;
  const timeout = AbortSignal.timeout(15000);
  // Try additional catalogs only if the first one lacks an exact match.
  const first = await searchCatalog(catalogs[0].origin, query, label, timeout);
  if (first || timeout.aborted) return first;
  const matches = await Promise.all(
    catalogs
      .slice(1)
      .map((c) => searchCatalog(c.origin, query, label, timeout)),
  );
  return matches.find(Boolean) ?? null;
}
