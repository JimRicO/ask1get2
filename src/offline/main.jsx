import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  BottleWine,
  ChevronRight,
  GlassWater,
  Heart,
  Martini,
  RefreshCw,
  Search,
  WifiOff,
  Wine,
  X,
} from "lucide-react";
import {
  offlineUser,
  readCellarSnapshot,
  readBarSnapshot,
  readCatalog,
} from "../lib/offline-cellar";
import { formatRack } from "../lib/rackLabel";
import { bottleSearch } from "../cocktail/bar.js";
import { measure, normalize, slug } from "../cocktail/recipes.js";
import { classics } from "../cocktail/reference.js";
import { published } from "../cocktail/published.js";
import "./reader.css";

const tabs = {
  cellar: ["My cellar", Wine],
  bar: ["My bar", BottleWine],
  mine: ["My recipes", BookOpen],
};
const join = (...values) => values.filter(Boolean).join(" · ");
const places = (w) =>
  Array.isArray(w.storage_locations) && w.storage_locations.length
    ? w.storage_locations
        .filter(Boolean)
        .map((x) =>
          join(
            x.location,
            formatRack(x.rack),
            x.quantity != null &&
              x.quantity + (x.quantity === 1 ? " bottle" : " bottles"),
          ),
        )
    : [w.storage_location].filter(Boolean);
const grapes = (w) =>
  Array.isArray(w.grape_varietals)
    ? w.grape_varietals
        .map((x) => x?.name || (typeof x === "string" && x))
        .filter(Boolean)
        .join(", ")
    : "";
const title = (item) => item.wine_name || item.label || item.name;
const info = (item) =>
  item.wine_name
    ? join(item.producer, item.appellation || item.region, item.country)
    : item.kind === "ingredient"
      ? join(item.label && item.name, item.category)
      : join(item.menu?.venue || item.base, item.glass || item.journal?.venue);
function preferences(user, key, fallback) {
  try {
    return (
      JSON.parse(localStorage.getItem("cocktailok.v1." + user + "." + key)) ??
      fallback
    );
  } catch {
    return fallback;
  }
}
function route() {
  const [section, id] = location.hash.slice(1).split("/");
  const wine = location.pathname.match(/^\/wine\/([^/]+)/);
  if (section === "bottle") return { tab: "bar", id };
  if (section === "favorites" || section === "recipe")
    return { tab: "mine", id, favorites: true };
  if (Object.hasOwn(tabs, section)) return { tab: section, id };
  return {
    tab: location.pathname === "/cocktail" ? "bar" : "cellar",
    id: wine?.[1],
  };
}

function returnOnline({ tab, id, favorites }) {
  const suffix = id ? "/" + encodeURIComponent(id) : "";
  const target =
    tab === "cellar"
      ? id
        ? "/wine" + suffix
        : "/cellar"
      : "/cocktail#" +
        (tab === "bar"
          ? id
            ? "bottle"
            : "bar"
          : favorites
            ? "favorites"
            : "mine") +
        suffix;
  // A hash-only URL update would leave the offline document in place.
  if (location.pathname === target.split("#")[0]) {
    history.replaceState(null, "", target);
    location.reload();
  } else location.replace(target);
}

function Section({ label, children }) {
  if (!children) return null;
  return (
    <section>
      <h3>{label}</h3>
      <div>{children}</div>
    </section>
  );
}
const BottleArt = React.lazy(() => import("./bottle-art.jsx"));

function Glass({ item }) {
  const Icon = item.wine_name
    ? Wine
    : item.kind === "ingredient"
      ? BottleWine
      : item.menuOnly
        ? BookOpen
        : item.glass?.includes("Rocks")
          ? GlassWater
          : Martini;
  const fallback = (
    <span className="thumb" aria-hidden="true">
      <Icon size={23} strokeWidth={1.5} />
    </span>
  );
  if (item.photoMode === "scan") return fallback;
  const clean = item.cleanThumb?.startsWith("data:image/jpeg;base64,") && (
    <img className="thumb product" src={item.cleanThumb} alt="" />
  );
  if (item.kind !== "ingredient" || item.photoMode === "clean")
    return clean || fallback;
  return (
    <React.Suspense fallback={fallback}>
      <BottleArt item={item} fallback={clean || fallback} />
    </React.Suspense>
  );
}
function Detail({ item, close, user }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const journal = item.journal || {};
  const menu = item.menu || {};
  const wine = !!item.wine_name;
  const ingredient = item.kind === "ingredient";
  return (
    <dialog
      ref={ref}
      aria-labelledby="item-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header className="dialog-head">
          <span className="eyebrow">
            {wine ? "My cellar" : ingredient ? "My bar" : "Cocktail OK"}
          </span>
          <button type="button" aria-label="Close details" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div className="detail">
          <span className="eyebrow">
            {wine
              ? join(item.wine_type, item.vintage_year)
              : ingredient
                ? item.category
                : item.menuOnly
                  ? "Menu"
                  : item.base}
          </span>
          <h2 id="item-title">{title(item)}</h2>
          <p className="muted">{info(item)}</p>
          {wine ? (
            <>
              <Section label="In the cellar">
                {item.current_stock
                  ? item.current_stock +
                    (item.current_stock === 1 ? " bottle" : " bottles")
                  : "Out of stock"}
              </Section>
              <Section label="Storage">{places(item).join("\n")}</Section>
              <Section label="Origin">
                {join(item.region, item.appellation, item.country)}
              </Section>
              <Section label="Grapes">{grapes(item)}</Section>
              <Section label="Drinking window">
                {item.optimal_drinking_window}
              </Section>
              <Section label="Your notes">{item.notes}</Section>
              <Section label="Tasting notes">{item.ai_tasting_notes}</Section>
              <Section label="Food pairings">
                {item.ai_food_pairings?.join(" · ")}
              </Section>
              <Section label="Wine">{item.description}</Section>
              <Section label="Estate">{item.domain_description}</Section>
            </>
          ) : ingredient ? (
            <>
              <Section label="Stock">
                {item.inStock ? "In stock" : "Out of stock"}
              </Section>
              <Section label="Profile">{item.research?.profile}</Section>
              <Section label="About">{item.research?.summary}</Section>
            </>
          ) : (
            <>
              <Section label="Style">
                {item.description || item.flavors?.join(" · ")}
              </Section>
              <Section label="On the menu">{menu.listing}</Section>
              {!!item.ingredients?.length && (
                <Section label="Ingredients">
                  <ul>
                    {item.ingredients.map((line, i) => (
                      <li key={i}>
                        <span>{line[0]}</span>
                        <strong>{measure(line)}</strong>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              <Section label="Method">{item.method}</Section>
              <Section label="Glass">{item.glass}</Section>
              <Section label="Garnish">{item.garnish}</Section>
              <Section label="Origin">
                {join(
                  journal.origin,
                  journal.creator,
                  journal.venue || menu.venue,
                  journal.location || menu.location,
                  journal.date || menu.date,
                  journal.price || menu.price,
                )}
              </Section>
              <Section label="Source">
                {journal.link ||
                  menu.url ||
                  item.research?.sources?.[0] ||
                  item.source?.url}
              </Section>
              <Section label="Your rating">
                {journal.rating && "★".repeat(journal.rating)}
              </Section>
              <Section label="Your notes">
                {[
                  ...new Set([
                    journal.notes,
                    preferences(user, "note." + item.id, ""),
                  ]),
                ]
                  .filter(Boolean)
                  .join("\n")}
              </Section>
              <Section label="Scanned text">{item.scanSource?.raw}</Section>
            </>
          )}
        </div>
      </article>
    </dialog>
  );
}

function Library({ user, cellar, bar, catalog }) {
  const [page, setPage] = useState(route);
  const [query, setQuery] = useState("");
  const { tab, id } = page;
  const [filter, setFilter] = useState(page.favorites ? 1 : 0);
  const fromList = useRef(false);
  useEffect(() => {
    const change = () => {
      const next = route();
      if (next.tab !== tab) {
        setQuery("");
        setFilter(next.favorites ? 1 : 0);
        window.scrollTo(0, 0);
      }
      if (next.favorites) setFilter(1);
      if (!next.id) fromList.current = false;
      setPage(next);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [tab]);
  const wines = cellar?.wines || [];
  const entries = (bar?.entries || []).map(({ payload, id, kind }) => ({
    ...payload,
    id,
    kind,
  }));
  const bottles = entries.filter((x) => x.kind === "ingredient");
  const personal = entries.filter((x) => x.kind === "recipe");
  const savedIds = preferences(user, "favorites", []);
  const liked = new Set(Array.isArray(savedIds) ? savedIds.map(String) : []);
  const available = [
    ...personal,
    ...catalog.map(({ id, recipe }) => ({ ...recipe, id })),
    ...classics,
    ...published,
  ];
  const favorites = available.filter((x) => liked.has(String(x.id)));
  const wine = tab === "cellar",
    recipe = tab === "mine";
  const items = wine ? wines : recipe ? available : bottles;
  const selected =
    id && items.find((x) => String(x.id) === id || (recipe && slug(x) === id));
  const choices = wine
    ? [
        ["In stock", wines.filter((w) => w.current_stock > 0)],
        ["Archive", wines.filter((w) => !w.current_stock)],
      ]
    : recipe
      ? [
          ["My recipes", personal],
          ["Favorites", favorites],
        ]
      : [
          ["All", bottles],
          ["In stock", bottles.filter((x) => x.inStock)],
        ];
  const rows = choices[filter][1];
  const search = normalize(query);
  const found = !search
    ? rows
    : tab === "bar"
      ? rows.filter(bottleSearch(search))
      : rows.filter((item) =>
          normalize(
            join(
              title(item),
              info(item),
              item.vintage_year,
              places(item).join(" "),
              grapes(item),
              item.base,
              item.name,
              item.ingredients?.map((line) => line[0]).join(" "),
              item.menu?.listing,
              item.journal?.origin,
            ),
          ).includes(search),
        );
  const saved = wine ? cellar : bar;
  function close() {
    if (fromList.current) return history.back();
    const target = recipe && filter ? "favorites" : tab;
    history.replaceState(null, "", "#" + target);
    setPage({ tab, favorites: target === "favorites" });
  }
  return (
    <div className={"view " + (wine ? "wine" : "cocktail")}>
      <header className="brand">
        <img alt="" src="/icons/wv-192.png" width="44" height="44" />
        <span>
          Wine <i>&amp;</i> Virtue
        </span>
        <button
          onClick={() => returnOnline(page)}
          aria-label="Reconnect"
          title="Reconnect"
        >
          <WifiOff size={16} />
          Offline <RefreshCw size={14} />
        </button>
      </header>
      <div className="collection">
        <div className="eyebrow">
          {wine ? "Private collection" : "Cocktail OK"}
        </div>
        <h1>{tabs[tab][0]}</h1>
        <p className="muted status">
          {saved
            ? "Read only · " +
              (saved.complete === false ? "Partial copy · " : "") +
              "Saved " +
              new Date(saved.savedAt).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })
            : "Connect to sync this collection."}
        </p>
        <label className="search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Search collection"
            placeholder={
              wine
                ? "Wine, region, vintage or rack"
                : recipe
                  ? "Cocktail or ingredient"
                  : "Bottle or ingredient"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="filters">
          {choices.map(([label, list], i) => (
            <button
              key={i}
              aria-pressed={i === filter}
              onClick={() => {
                setFilter(i);
                setQuery("");
              }}
            >
              {label} <span>{list.length}</span>
            </button>
          ))}
        </div>
        <div className="results">
          {found.map((item) => (
            <a
              key={item.id}
              className="item"
              href={
                "#" + (recipe && filter ? "favorites" : tab) + "/" + item.id
              }
              onClick={() => {
                fromList.current = true;
              }}
            >
              <Glass item={item} />
              <span className="text">
                <strong>
                  {title(item)}
                  {wine && item.vintage_year ? " · " + item.vintage_year : ""}
                </strong>
                <small>{info(item)}</small>
                {wine && (
                  <small className="storage">{places(item).join(" · ")}</small>
                )}
              </span>
              {wine ? (
                <span className="count">× {item.current_stock || 0}</span>
              ) : recipe ? (
                liked.has(String(item.id)) && (
                  <Heart size={16} fill="currentColor" />
                )
              ) : (
                <span className={item.inStock ? "stock" : "muted"}>
                  {item.inStock ? "In stock" : "Out"}
                </span>
              )}
              <ChevronRight className="arrow" size={17} />
            </a>
          ))}
        </div>
        {!found.length && (
          <div role="status" className="empty">
            {query ? (
              <>
                No matches
                <button onClick={() => setQuery("")}>Clear search</button>
              </>
            ) : !saved ? (
              <>
                No offline copy yet.
                <button onClick={() => returnOnline(page)}>
                  Connect and sync
                </button>
              </>
            ) : filter && recipe ? (
              "No saved favorites on this device."
            ) : (
              "No entries in this list."
            )}
          </div>
        )}
      </div>
      <nav aria-label="Offline collections">
        {Object.entries(tabs).map(([key, [label, Icon]]) => (
          <a
            key={key}
            href={"#" + key}
            aria-current={key === tab ? "page" : undefined}
          >
            <Icon size={23} strokeWidth={1.6} />
            {label}
          </a>
        ))}
      </nav>
      {selected && <Detail item={selected} user={user} close={close} />}
    </div>
  );
}

function Reader() {
  const [copy, setCopy] = useState(undefined);
  useEffect(() => {
    let version = 0;
    let current;
    async function open() {
      const user = offlineUser();
      const ticket = ++version;
      if (user !== current) setCopy(user ? undefined : null);
      current = user;
      if (!user) {
        setCopy(null);
        return;
      }
      const [cellar, bar, catalog] = await Promise.all([
        readCellarSnapshot(user),
        readBarSnapshot(user),
        readCatalog(user),
      ]);
      if (ticket === version && user === offlineUser())
        setCopy({ user, cellar, bar, catalog: catalog || [] });
    }
    function hide() {
      document.body.hidden = true;
    }
    function show() {
      if (current !== offlineUser()) setCopy(null);
      document.body.hidden = false;
      void open();
    }
    const reconnect = () => returnOnline(route());
    window.addEventListener("online", reconnect);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    window.addEventListener("storage", open);
    void open();
    return () => {
      version++;
      window.removeEventListener("online", reconnect);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      window.removeEventListener("storage", open);
    };
  }, []);
  if (copy) return <Library key={copy.user} {...copy} />;
  return (
    <div className="locked" role="status">
      <img src="/icons/wv-192.png" width="84" alt="" />
      <h1>Wine &amp; Virtue</h1>
      {copy === null ? (
        <>
          <p>Connect and sign in to open your private collection.</p>
          <button onClick={() => returnOnline(route())}>Try again</button>
        </>
      ) : (
        <p>Opening your collection…</p>
      )}
    </div>
  );
}
createRoot(document.querySelector("#archive")).render(<Reader />);
