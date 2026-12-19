// Sourced, single-serving formulas kept available even when research is off.
// This shelf is separate from both the Canva originals and the classic editions.
export const published = [
  {
    id: 401,
    name: "Ti’ Punch Vieux",
    base: "Rum",
    flavors: ["Bold", "Citrusy"],
    color: "171 94 35",
    glass: "Rocks glass",
    garnish: "Lime peel",
    ingredients: [
      ["Aged rhum agricole", 60, "ml"],
      ["Brown sugar syrup", 1, "bar spoon"],
      ["Lime juice", 10, "drop"],
    ],
    method:
      "Stir the rhum and syrup together in the glass. Squeeze a few drops from a piece of lime, add the peel and serve without ice.",
    description: "Just enough lime and sugar to let the aged cane spirit lead.",
    attribution: "Quaff Magazine",
    edition: "Published",
    aliases: "ti punch vieux agricole rhum",
    research: {
      summary:
        "Adapted from Quaff. The lime measure is approximate. The magazine features Trois Rivières.",
      sources: ["https://quaff-magazine.com/recette-cocktail-ti-punch-vieux/"],
    },
  },
  {
    id: 402,
    name: "Pandan Spritz",
    base: "Pandan liqueur",
    flavors: ["Bubbly", "Herbal"],
    color: "113 135 62",
    glass: "Wine glass",
    garnish: "Lemongrass",
    ingredients: [
      ["Pandan liqueur", 50, "ml"],
      ["Prosecco", 150, "ml"],
    ],
    method:
      "Pour pandan liqueur into an ice-filled wine glass. Add cold prosecco and stir once. Bruise the lemongrass to release its fragrance.",
    description: "A sparkling aperitif with a fragrant lemongrass finish.",
    path: "bandoeng22-pandan-spritz",
  },
  {
    id: 403,
    name: "Pandan Mai Tai",
    base: "Rum",
    flavors: ["Tropical", "Nutty"],
    color: "189 135 62",
    glass: "Tumbler",
    garnish: "Mint, lime wedge and cherry",
    ingredients: [
      ["White rum", 40, "ml"],
      ["Orange curaçao", 20, "ml"],
      ["Orgeat", 15, "ml"],
      ["Lime juice", 30, "ml"],
      ["Pandan liqueur", 20, "ml"],
    ],
    method:
      "Shake everything except the pandan liqueur with ice. Strain over fresh ice, cover with crushed ice and float the pandan on top.",
    description: "Pandan floats above a bright mix of lime, almond and orange.",
    path: "bandoeng22-pandan-mai-tai",
  },
  {
    id: 404,
    name: "Pandan Dark ’n’ Stormy",
    base: "Rum",
    flavors: ["Spicy", "Tropical"],
    color: "145 97 44",
    glass: "Highball glass",
    garnish: "Lime wedge",
    ingredients: [
      ["Dark rum", 50, "ml"],
      ["Pandan liqueur", 30, "ml"],
      ["Ginger beer", 100, "ml"],
      ["Lime", 0.5, "piece"],
    ],
    method:
      "Pour pandan and ginger beer over ice, squeeze in the lime and slowly float the rum. One or two dashes of Angostura are optional.",
    description: "A ginger highball with a fragrant pandan layer.",
    path: "pandan-dark-n-stormy",
  },
].map(({ path, ...record }) => ({
  kind: "published",
  ...(path
    ? {
        attribution: "Bandoeng ’22",
        edition: "Producer",
        aliases: "bandoeng 22 pandan",
        research: {
          summary:
            "Adapted from the producer’s recipe with Bandoeng ’22 Pandan Liqueur.",
          sources: ["https://bandoeng22.com/" + path + "/"],
        },
      }
    : {}),
  ...record,
}));
