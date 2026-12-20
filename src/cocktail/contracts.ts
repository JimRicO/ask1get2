import { productPhoto } from "./bottle-search";
import { z } from "zod";

// Only public catalogue identifiers cross this boundary. No search text or inventory.
export const cocktailDBInput = z.union([
  z.object({ section: z.literal("index") }).strict(),
  z
    .object({
      section: z.enum(["recipes", "spirits", "brands"]),
      slug: z
        .string()
        .max(140)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    })
    .strict(),
]);
export type CocktailDBRequest = z.infer<typeof cocktailDBInput>;

export const ingredientGroups = [
  "Spirits",
  "Liqueurs",
  "Wine & vermouth",
  "Mixers",
  "Juices",
  "Syrups",
  "Garnishes",
  "Bitters & extras",
  "Other",
] as const;
export const measures = [
  "part",
  "ml",
  "cl",
  "oz",
  "dash",
  "drop",
  "splash",
  "cup",
  "tsp",
  "tbsp",
  "bar spoon",
  "coffee spoon",
  "leaf",
  "slice",
  "wedge",
  "piece",
  "small handful",
  "To top",
  "To fill",
  "For foam",
  "To taste",
] as const;
const short = z.string().trim().max(100);
const name = short.min(1);
export const scanResult = z.object({
  name,
  label: short.nullish().transform((v) => v ?? ""),
  category: z.enum(ingredientGroups).catch("Other"),
});
const source = z
  .string()
  .max(2048)
  .url()
  .refine((raw) => {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return false;
    }
    return (
      !!url &&
      url.protocol === "https:" &&
      !!url.hostname &&
      !url.username &&
      !url.password
    );
  });
// Accept addresses as people type them. Keep external research citations strict.
const website = z
  .string()
  .trim()
  .transform((value) => {
    if (!value) return undefined;
    if (/^[a-z][a-z\d+.-]*:/i.test(value))
      return value.replace(/^http:\/\//i, "https://");
    return "https://" + value.replace(/^\/\//, "");
  })
  .pipe(source.optional());
const info = z.object({
  summary: z.string().trim().max(800).default(""),
  profile: z.string().trim().min(2).max(46).optional().catch(undefined),
  sources: z
    .array(z.string())
    .transform((links) =>
      [...new Set(links)]
        .filter((link) => source.safeParse(link).success)
        .slice(0, 4),
    ),
});
export const evidence = info.refine((v) => v.sources.length > 0);
export const ingredientResearch = info
  .extend({
    thumbnail: productPhoto.optional().catch(undefined),
  })
  .refine((v) => v.sources.length > 0);
const ingredient = z
  .tuple([name, z.number().positive().max(10000).nullable(), z.enum(measures)])
  .refine(
    ([, n, u]) => (n === null) === (u.startsWith("To ") || u === "For foam"),
  );
export const menuSource = z.object({
  venue: z.string().trim().max(180),
  location: z.string().trim().max(180),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: name,
  price: z.string().trim().max(45),
  listing: z.string().trim().max(2000),
  url: website.optional(),
});
export const journalData = z.object({
  venue: z.string().trim().max(180).optional(),
  location: z.string().trim().max(180).optional(),
  creator: z.string().trim().max(180).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  price: z.string().trim().max(45).optional(),
  origin: z.string().trim().max(250).optional(),
  link: website.optional(),
  notes: z.string().trim().max(3000).optional(),
  rating: z.number().int().min(1).max(5).optional(),
});
export const photoSource = z.object({
  raw: z.string().trim().min(1).max(12000),
  language: z.string().trim().max(120),
  uncertain: z.string().trim().max(800),
  related: short,
  labels: z.array(z.tuple([name, short])).max(30),
  reconstruction: z.string().trim().max(500).optional(),
});
export const recipeData = z.object({
  journal: journalData.optional(),
  menu: menuSource.optional(),
  name,
  base: name,
  flavors: z.array(name).min(1).max(8),
  ingredients: z.array(ingredient).min(1).max(30),
  method: z.string().trim().min(1).max(3000),
  description: z.string().trim().max(500).default(""),
  glass: short.default(""),
  garnish: short.default(""),
  research: evidence.optional(),
  inspiredBy: z.object({ id: name, name }).optional().catch(undefined),
});
// A menu listing can have no published measures or instructions.
export const menuCard = z.object({
  journal: journalData.optional(),
  menuOnly: z.literal(true),
  menu: menuSource,
  name,
  base: z.literal("Menu"),
  ingredients: z.array(ingredient).length(0),
  flavors: z.tuple([z.literal("Menu")]),
  description: z.literal(""),
  method: z.literal(""),
  glass: z.literal(""),
  garnish: z.literal(""),
});
// Incomplete scanned cards can be preserved faithfully without making all
// other recipes accept missing instructions or arbitrary null measures.
export const photoRecipe = recipeData.extend({
  scanSource: photoSource,
  method: z.string().trim().max(3000),
  ingredients: z
    .array(
      z.union([ingredient, z.tuple([name, z.null(), z.literal("Not listed")])]),
    )
    .min(1)
    .max(30),
});
export const storedRecipe = z.union([
  menuCard,
  photoRecipe,
  recipeData.extend({ scanSource: z.never().optional() }),
]);
export const ingredientData = scanResult.extend({
  inStock: z.boolean(),
  research: ingredientResearch.optional(),
  photoMode: z.enum(["bottle", "scan", "clean"]).optional().catch(undefined),
  // Only a small derived JPEG can live here. Full scans stay in private Storage.
  cleanThumb: z
    .string()
    .max(90000)
    .regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/)
    .optional()
    .catch(undefined),
});
export const searchedRecipe = recipeData
  .omit({ inspiredBy: true, menu: true, journal: true })
  .extend({ research: evidence });
export function parseResult(text?: string) {
  if (!text) return null;
  try {
    return JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    ) as unknown;
  } catch {
    return null;
  }
}

type Wine = {
  wine_name: string;
  producer: string | null;
  vintage_year: number | null;
  wine_type: string | null;
  appellation: string | null;
  region: string | null;
};
export function cellarIngredient(wine: Wine) {
  const types: Record<string, string> = {
    red: "Red wine",
    white: "White wine",
    rose: "Rosé",
    sparkling: "Sparkling wine",
    dessert: "Dessert wine",
    fortified: "Fortified wine",
  };
  const text = [wine.wine_name, wine.appellation, wine.region]
    .filter(Boolean)
    .join(" ");
  const name = /\bprosecco\b/i.test(text)
    ? "Prosecco"
    : /\bchampagne\b/i.test(text) && wine.wine_type === "sparkling"
      ? "Champagne"
      : types[wine.wine_type || ""] || "Wine";
  const label = [
    wine.producer &&
    !wine.wine_name.toLowerCase().includes(wine.producer.toLowerCase())
      ? wine.producer
      : "",
    wine.wine_name,
    wine.vintage_year,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 100);
  return { name, label, category: "Wine & vermouth" as const, inStock: true };
}
