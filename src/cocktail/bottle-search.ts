import { z } from "zod";

// Only hold on to product images returned by the catalog. Never use arbitrary URLs
// returned by a language model, or redirect search requests to a user-supplied host.
const origin = "https://mrliquor.com.au";
const photoPath =
  /^\/s\/files\/1\/0224\/6554\/4272\/(?:products|files)\/[a-z0-9_%.+~-]+\.(?:png|jpe?g|webp)$/i;
const pagePath = /^\/products\/[a-z0-9-]+$/i;
function checked(raw: string, host: string, pattern: RegExp) {
  try {
    const url = new URL(raw);
    return (
      url.origin === host &&
      !url.username &&
      !url.password &&
      pattern.test(url.pathname)
    );
  } catch {
    return false;
  }
}
export const productPhoto = z.object({
  url: z
    .string()
    .max(1000)
    .refine((value) => checked(value, "https://cdn.shopify.com", photoPath)),
  source: z
    .string()
    .max(1000)
    .refine((value) => checked(value, origin, pagePath)),
  title: z.string().trim().min(1).max(160),
});
export type ProductPhoto = z.infer<typeof productPhoto>;

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .replace(/\b\d+(?:\.\d+)?\s*(?:ml|cl|l|lt|oz)\b/g, "")
    .replace(/\bwhisky\b/g, "whiskey")
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const same = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join(" ") === [...b].sort().join(" ");

// Search suggestions can include unrelated and flavored variants. Require a
// full name match, ignoring package size and optionally the category suffix.
export function matchProduct(results: unknown, query: string, label?: string) {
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
      /* A bad catalog result must not prevent the normal text search. */
    }
  }
  return null;
}

export async function findBottle(query: string, label?: string) {
  if (query.length < 3) return null;
  const url = new URL("/search/suggest.json", origin);
  url.searchParams.set("q", query);
  url.searchParams.set("resources[type]", "product");
  url.searchParams.set("resources[limit]", "5");
  try {
    const result = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!result.ok) return null;
    const body = (await result.json()) as {
      resources?: { results?: { products?: unknown } };
    };
    return matchProduct(body?.resources?.results?.products, query, label);
  } catch {
    return null;
  }
}
