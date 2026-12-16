import type { cocktailStore } from "./store";
type Storage = ReturnType<typeof cocktailStore>;
type Services = Storage & {
  scan: (photo: string) => Promise<unknown>;
  research: (kind: "ingredient" | "recipe", query: string) => Promise<unknown>;
  go: (hash: string, replace: boolean, recipe: boolean) => void;
  back: () => void;
};
export function mount(
  root: ShadowRoot,
  service: Services,
  collection: Awaited<ReturnType<Storage["catalog"]>>,
): () => void;
