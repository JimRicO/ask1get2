import type { CocktailDBRequest } from "./contracts";
import type { cocktailStore } from "./store";
type Storage = ReturnType<typeof cocktailStore>;
type Services = Storage & {
  clean: (imageUrl: string) => Promise<string>;
  scan: (
    photo: string,
    mode?: "auto" | "food" | "menu" | "bottle",
    locale?: string,
  ) => Promise<unknown>;
  research: (
    kind: "ingredient" | "recipe",
    query: string,
    options?: {
      automatic?: boolean;
      label?: string;
      withPhoto?: boolean;
      photoOnly?: boolean;
    },
  ) => Promise<unknown>;
  cocktailDB: (
    request: CocktailDBRequest,
    signal: AbortSignal,
  ) => Promise<unknown>;
  webPolicy: () => "auto" | "ask" | "off";
  autoResearch: () => boolean;
  autoPhotos: () => boolean;
  go: (hash: string, replace: boolean, recipe: boolean) => void;
  back: () => void;
};
export function mount(
  root: ShadowRoot,
  service: Services,
  collection: Awaited<ReturnType<Storage["catalog"]>>,
): () => void;
