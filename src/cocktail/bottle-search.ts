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
  { origin: "https://www.cocktailemporium.com", path: "/s/files/1/0169/1062/" },
] as const;
const usCatalogs = [
  {
    origin: "https://www.bittersandbottles.com",
    path: "/s/files/1/1569/9643/",
  },
  { origin: "https://greenegrapewine.com", path: "/s/files/1/0591/7786/1291/" },
  { origin: "https://uptownspirits.com", path: "/s/files/1/0704/7007/4644/" },
  { origin: "https://www.delmesaliquor.com", path: "/s/files/1/1277/3667/" },
] as const;
const producers = [
  {
    maker: /\bda\s*vinci\s+gourmet\b/i,
    origin: "https://davincigourmet.com",
    path: "/s/files/1/0774/6813/9813/",
  },
] as const;
const catalogs = [...internationalCatalogs, ...usCatalogs, ...producers];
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
  "syrup",
]);
const words = (text: string) =>
  (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f’']/g, "")
      .replace(
        /\b\d+(?:[.,]\d+)?\s*(?:ml|cl|l|lt|(?:fl\.?\s*)?oz|litres?|liters?)\b/g,
        "",
      )
      .replace(/\bdistilled\s+(?=(?:london\s+)?dry\s+gin\b)/g, "")
      .replace(/\bda\s+vinci\b/g, "davinci")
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
  // Some stores omit the type ("Maker Añejo" vs "Maker Añejo Tequila").
  // Require two identifying words and never swap one category for another.
  const identity = (tokens: string[]) =>
    tokens.filter((w) => !categoryWords.has(w));
  const wanted = identity(requested);
  if (wanted.length >= 2 && same(wanted, product)) return true;
  if (
    requested.length >= 2 &&
    same(requested, identity(product)) &&
    product.length === requested.length + 1
  )
    return true;
  return (
    brand.length >= 2 &&
    identity(brand).length > 0 &&
    same(brand, product) &&
    requested.every((w) => brand.includes(w) || categoryWords.has(w))
  );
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
  // A long OCR label can bury the correct result. Retry a shorter search
  // within this store's original time budget. Verify against the full input.
  const producer = producers.find((p) => p.origin === origin);
  const full =
    (producer ? query.replace(producer.maker, "").trim() : label?.trim()) ||
    query;
  const terms = words(full);
  const searches = [full];
  if (terms.length >= 4) {
    const short = terms
      .filter((t) => !categoryWords.has(t))
      .slice(0, 2)
      .join(" ");
    if (short.length >= 3) searches.push(short);
  }
  url.searchParams.set("resources[type]", "product");
  url.searchParams.set("resources[limit]", "8");
  for (const term of searches) {
    if (signal.aborted) return null;
    url.searchParams.set("q", term);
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
      const photo = matchProduct(
        body?.resources?.results?.products,
        query,
        label,
        origin,
      );
      if (photo) return photo;
    } catch {
      return null;
    }
  }
  return null;
}

export async function findBottle(query: string, label?: string) {
  if (query.length < 3) return null;
  // Search the maker by product/edition first, while still checking both
  // the maker and the full product name in the returned record.
  const producer = producers.find((p) => p.maker.test(query));
  if (producer) {
    const direct = await searchCatalog(
      producer.origin,
      query,
      label,
      AbortSignal.timeout(4000),
    );
    if (direct) return direct;
  }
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
