import { useEffect, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  readCocktailDB,
  researchCocktail,
  scanCocktailLabel,
} from "@/lib/cocktail-ai.functions";
import { removeWineBackground } from "@/lib/wine-ai.functions";
import { shouldResearch } from "@/lib/sommelier-expertise";
import { getSommelierPrefs } from "@/lib/sommelier-prefs";
import { mount } from "@/cocktail/runtime.js";
import { cocktailStore } from "@/cocktail/store";
import shell from "@/cocktail/shell.html?raw";
import design from "@/cocktail/design.css?raw";
import extension from "@/cocktail/extension.css?raw";
import "@/cocktail/fonts.css";

export default function Cocktail() {
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const clean = useServerFn(removeWineBackground);
  const scan = useServerFn(scanCocktailLabel);
  const research = useServerFn(researchCocktail);
  const catalogue = useServerFn(readCocktailDB);
  const [account, setAccount] = useState<string>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setAccount(session?.user.id);
      if (!session && (event === "INITIAL_SESSION" || event === "SIGNED_OUT")) {
        void router.navigate({ to: "/auth", replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);
  useEffect(() => {
    const el = host.current;
    if (!account || !el) return;
    // Isolate the original typography, native dialogs and bottom bar from the cellar's theme.
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const store = cocktailStore(supabase, account);
    let active = true,
      cleanup: (() => void) | undefined;
    const urls: string[] = [];
    async function start() {
      let unavailable = false;
      const originals = await store.catalog().catch(() => {
        unavailable = true;
        return [];
      });
      if (!active) return;
      for (const item of originals) {
        const bytes = Uint8Array.from(atob(item.drink.split(",")[1]), (c) =>
          c.charCodeAt(0),
        );
        item.drink = URL.createObjectURL(
          new Blob([bytes], { type: "image/png" }),
        );
        urls.push(item.drink);
      }
      root.innerHTML =
        "<style>" + design + "\n" + extension + "</style>" + shell;
      cleanup = mount(
        root,
        {
          ...store,
          clean: async (imageUrl) =>
            (await clean({ data: { imageUrl } })).processedImage,
          scan: (photo, mode = "auto", locale = navigator.language) =>
            scan({ data: { photo, mode, locale } }),
          cocktailDB: (data, signal) => {
            if (getSommelierPrefs().research === "off")
              return Promise.reject(new Error("Online search is off"));
            return catalogue({ data, signal });
          },
          webPolicy: () => getSommelierPrefs().research,
          autoResearch: () => shouldResearch(getSommelierPrefs()),
          autoPhotos: () => getSommelierPrefs().research !== "off",
          research: (kind, query, options = {}) => {
            // A saved label can be matched against public product catalogs
            // without starting a web search by the AI sommelier.
            const catalogOnly = kind === "ingredient" && options.photoOnly;
            const prefs = getSommelierPrefs();
            if (
              catalogOnly
                ? prefs.research === "off"
                : !shouldResearch(prefs, !options.automatic)
            )
              return Promise.resolve({ disabled: true });
            return research({
              data: {
                kind,
                query,
                label: options.label,
                withPhoto: options.withPhoto,
                photoOnly: options.photoOnly,
              },
            });
          },
          go: (hash, replace, recipe) => {
            const path = "/cocktail" + (hash === "#" ? "" : hash);
            const state = { cocktailRecipe: recipe };
            if (replace) router.history.replace(path, state);
            else router.history.push(path, state);
          },
          back: () => {
            void router.navigate({ to: "/cellar" });
          },
        },
        originals,
      );
      if (unavailable) {
        const banner = document.createElement("div");
        banner.className = "wrap wine-import";
        banner.setAttribute("role", "status");
        banner.innerHTML =
          '<button type="button">Originals unavailable · Reload collection</button>';
        banner.querySelector("button")!.onclick = () =>
          window.location.reload();
        root.querySelector("main")!.prepend(banner);
      }
      setReady(true);
    }
    void start();
    return () => {
      active = false;
      cleanup?.();
      root.replaceChildren();
      urls.forEach((url) => URL.revokeObjectURL(url));
      setReady(false);
    };
  }, [account, router, research, scan, clean, catalogue]);
  return (
    <>
      {!ready && (
        <main
          role="status"
          className="fixed inset-0 grid place-content-center justify-items-center gap-5 bg-[#0c0c0c] text-[#faf7f1]"
        >
          <img src="/cocktail-assets/icon.svg" alt="" width="46" height="46" />
          <p
            className="text-3xl"
            style={{ fontFamily: "CocktailBodoni,serif" }}
          >
            Cocktail <i>OK</i>
          </p>
          <p className="text-sm text-[#b7b5b1]">Opening your bar…</p>
          <button
            type="button"
            className="p-3 text-[#ff8159]"
            onClick={() => void router.navigate({ to: "/cellar" })}
          >
            Back to Wine Cellar
          </button>
        </main>
      )}
      <div ref={host} />
    </>
  );
}
