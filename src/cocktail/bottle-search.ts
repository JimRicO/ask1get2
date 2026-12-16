import { z } from "zod";

// Fixed public product catalogs. An image and its product page must be from
// the same catalog. Neither the AI response nor a user supplies a fetch URL.
const internationalCatalogs = [
  { origin: "https://mrliquor.com.au", path: "/s/files/1/0224/6554/4272/" },
  { origin: "https://mothercityliquor.co.za", path: "/s/files/1/3026/9496/" },
  {
    origin: "https://www.drydockliquor.co.za",
    path: "/s/files/1/0052/3966/8834/",
  },
] as const;
const usCatalogs = [
  {
    origin: "https://www.bittersandbottles.com",
    path: "/s/files/1/1569/9643/",
  },
  { origin: "https://greenegrapewine.com", path: "/s/files/1/0591/7786/1291/" },
  { origin: "https://uptownspirits.com", path: "/s/files/1/0704/7007/4644/" },
] as const;
const catalogs = [...internationalCatalogs, ...usCatalogs];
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

const categoryWords = new Set([
  "gin",
  "vodka",
  "rum",
  "tequila",
  "mezcal",
  "whiskey",
  "brandy",
  "cognac",
  "amaro",
  "aperitif",
  "vermouth",
  "liqueur",
  "bitters",
  "wine",
]);
const words = (text: string) =>
  (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f’']/g, "")
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:ml|cl|l|lt|oz|litres?|liters?)\b/g, "")
      .replace(/\baperitivo\b/g, "aperitif")
      .replace(/\band\b/g, " ")
      .replace(/\bwhisky\b/g, "whiskey")
      .replace(/\brhum\b/g, "rum")
      .replace(/\bliqueur de\b/g, "liqueur")
      .replace(/\begg\s+nog\b/g, "eggnog")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).filter((w, i, all) => !categoryWords.has(w) || all.indexOf(w) === i);
const same = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join(" ") === [...b].sort().join(" ");

// A store may omit the category, or list the producer in a separate
// field. Never discard an age, color, flavor or other edition identifier.
function corresponds(product: string[], requested: string[], brand: string[]) {
  if (same(requested, product)) return true;
  if (brand.length < 2 || !brand.some((w) => !categoryWords.has(w)))
    return false;
  if (!same(brand, product)) return false;
  return requested.every((w) => brand.includes(w) || categoryWords.has(w));
}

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
    vendor: z.string().nullish(),
    image: z.string().nullish(),
    featured_image: z.object({ url: z.string() }).nullish(),
    url: z.string(),
  });
  for (const entry of items.data) {
    const item = schema.safeParse(entry);
    if (!item.success) continue;
    const { title, vendor, url } = item.data;
    const image = item.data.image || item.data.featured_image?.url;
    if (!image) continue;
    const product = words(title);
    if (
      !corresponds(product, requested, brand) &&
      !(vendor && corresponds(words(vendor + " " + title), requested, brand))
    )
      continue;
    try {
      const src = new URL(image, origin);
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
  // The scan already separates maker and edition from the mixing style.
  // Avoid searches like "Dolin Rouge Vermouth de Chambéry Sweet vermouth".
  url.searchParams.set("q", label?.trim() || query);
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
  // Give each group a separate budget so a slow store can't starve
  // the others. Stop after the first group with a verified match.
  for (const group of [usCatalogs, internationalCatalogs]) {
    const timeout = AbortSignal.timeout(4000);
    const matches = await Promise.all(
      group.map((c) => searchCatalog(c.origin, query, label, timeout)),
    );
    const match = matches.find(Boolean);
    if (match) return match;
  }
  return null;
}
