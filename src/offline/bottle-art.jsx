import React from "react";
import { guideFor } from "../cocktail/ingredient-catalog.js";

// Pack the public reference art in one offline-only chunk. No requests for
// signed user photos or external catalog URLs when opening the bar offline.
const art = import.meta.glob(
  "../../public/cocktail-assets/ingredients/*.webp",
  {
    eager: true,
    import: "default",
    query: "?inline",
  },
);

export default function BottleArt({ item, fallback }) {
  const guide = guideFor(item);
  const src = guide?.product && art["../../public" + guide.src];
  return src ? <img className="thumb product" src={src} alt="" /> : fallback;
}
