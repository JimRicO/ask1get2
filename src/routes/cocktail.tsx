import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/lib/page-meta";
import Cocktail from "@/pages/Cocktail";

export const Route = createFileRoute("/cocktail")({
  ssr: false,
  head: () => ({
    meta: pageMeta(
      "Cocktail OK",
      "Scan a bottle, browse cocktail recipes and discover drinks you can mix with your bar.",
    ),
  }),
  component: Cocktail,
});
