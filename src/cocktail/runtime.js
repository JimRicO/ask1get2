import { bottleCutter } from "./bottle-cutout.js";
import { guideFor, quickNames } from "./ingredient-catalog.js";
import {
  createEnricher,
  createCutoutQueue,
  thumbnail,
  onPhotoError,
  profileFor,
} from "./ingredient-guide.js";
import {
  matches,
  measure,
  slug,
  normalize,
  remixDraft,
  guidanceCard,
} from "./recipes.js";
import { classics } from "./reference.js";
import {
  libraryMarkup,
  libraryPages,
  connections,
  partMeasures,
  glassArt,
} from "./library.js";
import {
  assess,
  rank,
  compose,
  groups,
  groupFor,
  provides,
  bottleSuggestions,
} from "./bar.js";
import { esc, icon, photoURL } from "./format.js";
import { makeEditor } from "./editor.js";
import { published } from "./published.js";
import { openMenu } from "./menu-editor.js";
import { journalInfo } from "./journal.js";
import { photoDraft, photoInfo } from "./photo-draft.js";
import { menuInfo } from "./menu.js";
import { pairDialog, foodMarkup } from "./pairings.js";
import { discovery } from "./discovery.js";
import { lookup, references } from "./lookup.js";

export function mount(root, service, collection) {
  const controller = new AbortController();
  const { signal } = controller;
  const watch = (el, event, handler) =>
    el.addEventListener(event, handler, { signal });
  const showOnline = discovery(service, launch, signal);
  const edit = makeEditor(root, service);
  const ordered = (rows, order) =>
    order.map((id) => rows.find((row) => row.id === id)).filter(Boolean);
  const originals = ordered(collection, [8, 2, 6, 9, 7, 4, 10, 5, 3, 1, 11]);
  const featured = originals.length
    ? ordered(originals, [10, 8, 2, 6, 7, 9, 4, 5, 3, 1, 11]).slice(0, 5)
    : ordered(classics, [108, 115, 112, 118, 110]);
  const shell = root.querySelector(".cocktail-shell");
  let hash = location.hash;
  function go(value, replace = false, isRecipe = false) {
    hash = value;
    service.go(value, replace, isRecipe);
  }

  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const countText = (n) => String(n).padStart(2, "0");
  const search = $("#query"),
    dialog = $("#recipe"),
    original = $("#original"),
    editor = $("#editor");
  const storeKey = "cocktailok.v1." + service.userId + ".";
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(storeKey + key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(storeKey + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  let favorites = new Set(read("favorites", []));
  let mode = read("layout", "grid"),
    page = "explore",
    segment = "all";
  let flight = 0;
  let slide = 0,
    current = null,
    servings = 1,
    lastRandom = null,
    toastTimer;
  let stock = [],
    personal = [],
    variations = [],
    all = [...originals, ...classics, ...published],
    ready = false,
    syncing = false,
    choices = [];
  let ranked = [],
    matchMap = new Map(),
    stockGroup = "",
    manuallySelected = false;
  let bottleId = "",
    picks = null,
    shelfPosition = null;
  const selectedBottle = () =>
    page === "bottle" && stock.find((i) => i.id === bottleId);
  function refreshPicks() {
    const item = selectedBottle();
    picks = item ? bottleSuggestions(item, stock, all) : null;
  }
  let signature = "",
    changes = 0;
  const needCutout = createCutoutQueue({
    cut: bottleCutter(signal),
    save: service.saveCutout,
    getStock: () => stock,
    signal,
    notify(item, cleanThumb) {
      item.cleanThumb = cleanThumb;
      changes++;
      editor.dispatchEvent(
        new CustomEvent("ingredient-cutout", {
          detail: { id: item.id, cleanThumb },
        }),
      );
      if (page === "bar") barView();
      if (item === selectedBottle()) intro();
    },
  });
  root.addEventListener(
    "error",
    (e) =>
      onPhotoError(e, (id, src) => {
        needCutout(
          stock.find((row) => row.id === id),
          src,
        );
      }),
    { capture: true, signal },
  );
  const enrich = createEnricher(
    { ...service, needCutout },
    () => stock,
    (item, research) => {
      item.research = research;
      editor.dispatchEvent(
        new CustomEvent("ingredient-research", {
          detail: { id: item.id, research },
        }),
      );
      if (page === "bar") barView();
      if (item === selectedBottle()) intro();
    },
    signal,
  );
  const noteKey = (id) => "note." + id;
  const getRec = (id) =>
    page === "bottle"
      ? picks?.all.find((m) => String(m.rec.id) === String(id))?.rec
      : [...all, ...variations].find((r) => String(r.id) === String(id));
  const active = () => stock.filter((i) => i.inStock);
  const plural = (n, one, many = one + "s") => n + " " + (n === 1 ? one : many);
  const linkTo = (p) =>
    p === "bottle" ? "#bottle/" + bottleId : p === "explore" ? "#" : "#" + p;
  const recordSlug = (r) =>
    page === "bottle" || r.kind === "recipe" || r.kind === "mix"
      ? r.id
      : slug(r);
  const recipeHash = (r) =>
    (page === "explore" ? "#recipe" : linkTo(page)) + "/" + recordSlug(r);
  const bucketName = (r) =>
    r.kind === "recipe"
      ? "My recipe"
      : r.kind === "classic" || r.kind === "published"
        ? r.edition || "Classic"
        : r.kind === "mix"
          ? "Bar variation"
          : "Original";
  const defaultTone = "198 81 27";
  const baseColor = (name) =>
    ({
      Gin: "105 148 103",
      Whiskey: "189 103 49",
      Rum: "200 119 44",
      Vodka: "95 134 166",
      Tequila: "204 143 54",
    })[name] || defaultTone;

  function say(text) {
    if (signal.aborted) return;
    clearTimeout(toastTimer);
    $("#toast").textContent = text;
    $("#toast").classList.add("visible");
    toastTimer = setTimeout(
      () => $("#toast").classList.remove("visible"),
      2700,
    );
  }
  function photo(rec, alt = "", priority = "auto") {
    if (rec.photo)
      return `<img class="custom-photo" src="${photoURL(rec)}" alt="${esc(alt)}" loading="lazy">`;
    if (!rec.box && rec.edition) return glassArt(rec);
    if (!rec.box) {
      const high = /highball|collins|mug/i.test(rec.glass);
      return `<span class="line-drink" aria-hidden="true">
      <svg viewBox="0 0 160 182" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      ${high ? '<path d="M45 32h70l-6 127H51zM47 57h66m-58 94h49M65 34l42-26"/><path d="m61 72 27-7 8 27-28 7zm4 45 22-13 13 21-23 15z" stroke-width="1.3"/>' : '<path d="M15 45h130L80 115zM80 115v43m-35 2q35-6 70 0M30 60h99m-57 8 48-59"/><ellipse cx="91" cy="45" rx="9" ry="12" transform="rotate(39 91 45)" fill="#20160f"/>'}
      <path d="M26 9v22m-11-11h22m-18-7 14 14m0-14L19 27M134 98v12m-6-6h12"/>
      </svg></span>`;
    }
    const [x, y, w, h] = rec.box;
    const [width, height, file] = rec.sheet
      ? [1448, 1086, "classics-" + rec.sheet]
      : [480, 600, rec.id];
    return `<span class="photo ${rec.sheet ? "sheet" : ""}" style="aspect-ratio:${w}/${h};--ratio:${h / w}">
    <img alt="${esc(alt)}" src="${rec.sheet ? "/cocktail-assets/drinks/" + file + ".webp" : esc(rec.drink)}" style="left:${(-x / w) * 100}%;top:${(-y / h) * 100}%;width:${(width / w) * 100}%;height:${(height / h) * 100}%" draggable="false" fetchpriority="${priority}">
  </span>`;
  }
  function favoriteButton(rec) {
    if (rec.kind === "mix") return "";
    return `<button type="button" class="favorite circle" data-favorite="${rec.id}">${icon("heart")}</button>`;
  }
  function syncFavorites() {
    for (const el of $$("[data-favorite]")) {
      const rec = getRec(el.dataset.favorite);
      if (!rec) continue;
      const saved = favorites.has(rec.id);
      el.setAttribute("aria-pressed", String(saved));
      el.setAttribute(
        "aria-label",
        saved
          ? "Remove " + rec.name + " from favorites"
          : "Add " + rec.name + " to favorites",
      );
      el.title = saved ? "Remove from favorites" : "Add to favorites";
    }
    const count = all.filter((r) => favorites.has(r.id)).length;
    $("#savedCount").textContent = count;
    $("#savedCount").hidden = !count;
    $("#favorites").setAttribute("aria-label", "Favorites (" + count + ")");
  }
  function toggleFavorite(id) {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    if (!write("favorites", [...favorites]))
      say("Favorites will only last for this session.");
    if (page === "favorites") render();
    else syncFavorites();
  }
  watch(window, "storage", (e) => {
    if (e.key === storeKey + "favorites" || e.key === null) {
      favorites = new Set(read("favorites", []));
      if (page === "favorites") render();
      else syncFavorites();
    }
  });

  function showAlert(text) {
    if (signal.aborted) return;
    const el = $("#alert");
    el.hidden = !text;
    el.innerHTML = text
      ? `<span>${esc(text)}</span><button class="text-icon" data-action="reload">Retry</button>`
      : "";
  }
  function loadFilters() {
    const recipes = picks
      ? picks.all.map((m) => m.rec)
      : [...all, ...variations];
    for (const [id, items] of [
      ["base", recipes.map((r) => r.base)],
      ["flavor", recipes.flatMap((r) => r.flavors)],
    ]) {
      const el = $("#" + id),
        prev = el.value;
      el.length = 1;
      for (const value of [...new Set(items)].sort())
        el.add(new Option(value, value));
      el.value = items.includes(prev) ? prev : "";
    }
  }
  function updateData() {
    all = [...originals, ...classics, ...published, ...personal];
    variations = compose(stock, all);
    ranked = rank(all, stock);
    refreshPicks();
    matchMap = new Map(ranked.map((m) => [m.rec.id, m]));
    loadFilters();
    if (page === "ideas" && !manuallySelected) segment = bestSegment();
  }
  async function sync() {
    if (syncing || signal.aborted) return;
    const before = changes;
    syncing = true;
    try {
      const data = await service.list();
      if (signal.aborted) return;
      if (changes !== before) return;
      showAlert("");
      const next = JSON.stringify(
        data.map((x) => [
          x.id,
          x.revision,
          x.photo,
          x.research?.summary,
          x.research?.profile,
          x.photoMode,
          !!x.cleanThumb,
          x.research?.thumbnail?.url,
        ]),
      );
      if (ready && signature === next) {
        enrich(stock);
        return;
      }
      stock = data.filter((x) => x.kind === "ingredient");
      personal = data
        .filter((x) => x.kind === "recipe")
        .map((x) => ({ ...x, color: baseColor(x.base) }));
      signature = next;
      ready = true;
      enrich(stock);
      updateData();
      render();
      if (!editor.open && hash.includes("/")) {
        if (!current || (page === "bottle" && !getRec(current.id))) route();
        else if (dialog.open && !current.menuOnly)
          $(".stock-detail", dialog).outerHTML = matchDetail(current);
      }
    } catch (err) {
      showAlert(err.message);
    } finally {
      syncing = false;
    }
  }
  async function commit(op) {
    const previous =
      op.kind === "ingredient" && stock.find((i) => i.id === op.id);
    if (previous?.cleanThumb && op.image === undefined && !op.data.cleanThumb)
      op.data.cleanThumb = previous.cleanThumb;
    if (
      previous?.research &&
      previous.name === op.data.name &&
      previous.label === op.data.label
    ) {
      if (!op.data.research) op.data.research = previous.research;
      else if (!op.data.research.thumbnail && previous.research.thumbnail)
        op.data.research = {
          ...op.data.research,
          thumbnail: previous.research.thumbnail,
        };
    }
    const entry = await service.change(op);
    if (signal.aborted) throw Error("Cocktail closed");
    changes++;
    signature = "";
    showAlert("");
    stock = stock.filter((i) => i.id !== entry.id);
    personal = personal.filter((i) => i.id !== entry.id);
    if (entry.kind === "recipe")
      personal.unshift({ ...entry, color: baseColor(entry.base) });
    if (entry.kind === "ingredient") {
      stock.unshift(entry);
      enrich([entry]);
    }
    if (op.kind === "delete") {
      favorites.delete(entry.id);
      write("favorites", [...favorites]);
      write(noteKey(entry.id), "");
    }
    updateData();
    return entry;
  }
  function onReading(result, photo, journal) {
    if (result.kind === "menu")
      return menuScan(false, undefined, { result, photo });
    if (result.kind === "bottle")
      return launch("ingredient", {
        name: result.name,
        label: result.label,
        category: result.category,
        photo,
        newPhoto: true,
      });
    const draft = photoDraft(result, photo);
    if (journal) draft.journal = { ...draft.journal, ...journal };
    launch("recipe", draft);
  }
  function menuScan(food = false, reference, initial) {
    openMenu(editor, {
      service,
      onReading,
      initial,
      food,
      reference,
      existing: personal,
      commit,
      signal,
      finish() {
        if (dialog.open) dialog.close();
        current = null;
        navigate("mine", !!reference);
        say("My recipes updated");
      },
      onDishes: (dishes) => pairFood(dishes),
    });
  }
  function pairFood(dishes) {
    pairDialog(editor, {
      recipes: [...all, ...variations],
      stock,
      openRecipe,
      scan: () => menuScan(true),
      dishes,
    });
  }
  function launch(kind, item = {}, scan = false) {
    const prev = current;
    edit({
      onReading,
      kind,
      item,
      scan,
      stock,
      async save(op) {
        const saved = await commit(op);
        if (kind === "recipe") {
          if (dialog.open) dialog.close();
          current = null;
          if (!prev || item.kind !== "recipe") {
            navigate("mine", !!prev);
          } else {
            render();
          }
          const rec = getRec(saved.id);
          if (prev && item.kind === "recipe") showRecipe(rec);
          else openRecipe(rec);
        } else {
          if (prev && page === "bottle" && !getRec(prev.id)) {
            go(linkTo(page), true);
            route(true);
          } else if (prev) {
            render();
            $(".stock-detail", dialog).outerHTML = matchDetail(prev);
          } else if (page === "bottle") render();
          else if (page !== "bar") navigate("bar");
          else {
            stockGroup = "";
            search.value = "";
            render();
          }
          say(
            item.id ? "Ingredient updated" : saved.name + " added to your bar",
          );
        }
      },
      async remove(record) {
        await commit({
          id: record.id,
          revision: record.revision,
          kind: "delete",
        });
        if (kind === "recipe") {
          dialog.close();
          current = null;
          go(linkTo(page), true);
        }
        if (page === "bottle" && record.id === bottleId) navigate("bar", true);
        render();
        say(kind === "recipe" ? "Cocktail deleted" : "Ingredient deleted");
      },
    });
  }
  async function quick(name, btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    const old = stock.find((i) => normalize(i.name) === normalize(name));
    try {
      if (old?.inStock) return;
      await commit({
        kind: "ingredient",
        id: old?.id || crypto.randomUUID(),
        revision: old?.revision || 0,
        data: {
          ...old,
          name,
          category: old?.category || groupFor(name),
          label: old?.label || "",
          inStock: true,
        },
      });
      stockGroup = "";
      render();
      say(name + " added to your bar");
    } catch (err) {
      showAlert(err.message);
    } finally {
      btn.disabled = false;
    }
  }
  function feature(index, animate = true) {
    slide = (index + featured.length) % featured.length;
    const rec = featured[slide];
    const [first, ...rest] = rec.name.split(" ");
    const second = rest.join(" ");
    $("#spotlight").style.setProperty("--tone", rec.color);
    $("#featuredText").innerHTML =
      `<div class="${animate ? "reveal" : ""}"><h1 data-size="${second.length > 7 ? "long" : "short"}">${esc(first)} <i>${esc(second)}</i></h1><p>${esc(rec.description)}</p></div>`;
    const hero = $("#heroPhoto");
    hero.innerHTML = `<div class="serve" data-page="${rec.id}">${photo(rec, "", "high")}<div class="reflection" style="height:100%">${photo(rec)}</div></div>`;
    hero.classList.remove("reveal");
    if (animate) {
      void hero.offsetWidth;
      hero.classList.add("reveal");
    }
    $("#saveFeatured").dataset.favorite = rec.id;
    $("#slideIndex").textContent = countText(slide + 1);
    $("#total").textContent = countText(featured.length);
    $("#progress").style.transform =
      "scaleX(" + (slide + 1) / featured.length + ")";
    syncFavorites();
  }
  $("#next").onclick = () => feature(slide + 1);
  $("#prev").onclick = () => feature(slide - 1);
  $("#view").onclick = () => openRecipe(featured[slide]);
  $("#heroPhoto").onclick = (e) => {
    if (e.target.closest(".serve")) openRecipe(featured[slide]);
  };
  $("#surprise").onclick = () => {
    if (page === "bottle") {
      if (!choices.length) return say("No cocktails in this selection.");
      const options =
        choices.length > 1
          ? choices.filter((r) => r.id !== lastRandom)
          : choices;
      const pick = options[Math.floor(Math.random() * options.length)];
      lastRandom = pick.id;
      return openRecipe(pick);
    }
    const pool = (choices.length > 2 ? choices : all).filter(
      (r) => r.id !== lastRandom && r.id !== featured[slide].id,
    );
    const pick = pool[Math.floor(Math.random() * pool.length)];
    lastRandom = pick.id;
    openRecipe(pick);
  };
  let swipe = null;
  $("#spotlight").addEventListener(
    "touchstart",
    (e) => {
      swipe = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true },
  );
  $("#spotlight").addEventListener(
    "touchend",
    (e) => {
      if (!swipe || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - swipe.clientX;
      const dy = e.changedTouches[0].clientY - swipe.clientY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 1.4 * Math.abs(dy))
        feature(slide + (dx < 0 ? 1 : -1));
      swipe = null;
    },
    { passive: true },
  );

  const titles = {
    explore: "The collection",
    mine: "My recipes",
    ideas: "For you",
    bar: "My bar",
    bottle: "Cocktails",
    favorites: "Favorites",
    ...libraryPages,
  };
  function action(key, label, symbol, style = "primary") {
    return `<button class="${style}" data-action="${key}">${symbol ? icon(symbol) : ""}${label}</button>`;
  }
  const pickBar = () =>
    action("ingredient", "Add ingredient", "plus", "secondary");
  const scanButton = () => action("scan", "Scan a photo", "camera");
  const create = () => action("create", "Create cocktail", "plus");
  const availableCount = () => ranked.filter((m) => m.ready).length;
  const bestSegment = () =>
    availableCount()
      ? "ready"
      : variations.length
        ? "mixes"
        : ranked.some((m) => m.missing.length === 1)
          ? "near"
          : "more";
  const matchName = (n) =>
    n === "Bourbon or rye"
      ? "Bourbon"
      : n === "Champagne or Prosecco"
        ? "Champagne"
        : n;
  const tabs = (rows, selected, attr = "segment") =>
    `<div class="tabs" role="group" aria-label="Choose a collection">${rows.map(([value, title, count]) => `<button data-${attr}="${esc(value)}" aria-pressed="${value === selected}">${esc(title)}${count !== undefined ? `<span>${count}</span>` : ""}</button>`).join("")}</div>`;

  function intro() {
    const el = $("#pageIntro");
    el.hidden = !["bar", "mine", "ideas", "bottle"].includes(page);
    if (el.hidden) return;
    if (page === "bottle") {
      const item = selectedBottle();
      el.className = "wrap bottle-heading";
      el.innerHTML =
        action("shelf", "My bar", "prev", "text-icon shelf-back") +
        (item
          ? `<div class="chosen-bottle">
          ${thumbnail(item)}
          <div><span class="eyebrow">Cocktails with</span>
          <h1>${esc(item.label || item.name)}</h1>
          <p>${esc(item.label ? item.name : item.category)} · ${item.inStock ? "In stock" : "Out of stock"}</p></div>
          <button class="circle" data-item="${esc(item.id)}" aria-label="Edit ${esc(item.label || item.name)}">${icon("note")}</button>
        </div>`
          : `<h1>${ready ? "Bottle unavailable" : "Loading your bar…"}</h1>`);
      return;
    }
    const n = active().length;
    const details = {
      bar: [
        n
          ? plural(n, "ingredient") + " in stock"
          : "Start with a bottle, mixer or garnish.",
        scanButton() + pickBar(),
      ],
      ideas: [
        n
          ? "Matched to " +
            plural(n, "ingredient") +
            " in your bar. Ice, water and garnishes are optional."
          : "Add what you have to see your matches.",
        action("pair", "Pair food", "plate") +
          (n
            ? action("bar", "Manage my bar", "bottle", "secondary")
            : pickBar()),
      ],
      mine: [
        "Your cocktails, remixes and saved menus.",
        scanButton() +
          action("create", "Create cocktail", "plus", "secondary") +
          action("research", "Find a recipe", "search", "secondary") +
          action("menu", "Scan menu", "camera", "secondary"),
      ],
    };
    el.className =
      "wrap " +
      (page === "bar" || (!n && page === "ideas")
        ? "bar-banner"
        : "page-heading");
    const [subtitle, buttons] = details[page];
    el.innerHTML = `<div><h1>${page === "bar" ? "My <i>bar</i>" : page === "ideas" ? "For <i>you</i>" : "My <i>recipes</i>"}</h1>
    <p>${subtitle}</p></div><div class="header-buttons">${buttons}</div>`;
  }
  function quickList() {
    const names = quickNames
      .filter((n) => !active().some((i) => provides(i, n)))
      .slice(0, stock.length ? 10 : 16);
    return names.length
      ? `<div class="quick"><h2>Quick add</h2>
    <div class="chips">${names.map((n) => `<button data-quick="${n}" class="chip">${icon("plus")}${n}</button>`).join("")}</div></div>`
      : "";
  }
  function barView() {
    const el = $("#inventory");
    const q = normalize(search.value);
    const selected = stock.filter(
      (i) =>
        (!stockGroup || i.category === stockGroup) &&
        normalize([i.name, i.category, i.label].join(" ")).includes(q),
    );
    enrich(stock);
    const categories = Object.keys(groups).filter((g) =>
      stock.some((i) => i.category === g),
    );
    const closeMatches = ranked.filter((r) => r.missing.length === 1).length;
    const stats = [
      availableCount() && plural(availableCount(), "recipe") + " ready",
      variations.length && plural(variations.length, "bar mix", "bar mixes"),
      closeMatches && closeMatches + " almost ready",
    ].filter(Boolean);
    const fromCellar = `<div class="wine-import">${action("wine", "From my cellar", "bottle", "text-icon")}</div>`;
    const see = `<div class="bar-call"><div>${icon("mix")}<span>${stats.length ? stats.join(" · ") : "Find cocktails with your ingredients"}</span></div>${action("ideas", "See suggestions", "", "secondary")}</div>`;
    if (!stock.length) {
      el.innerHTML =
        fromCellar +
        `${quickList()}<div class="tip">Try adding gin and tonic water for your first match.</div>`;
      return;
    }
    el.innerHTML =
      see +
      fromCellar +
      `<div class="inventory-head"><h2>Ingredients</h2><span>${stock.length}</span></div>` +
      tabs(
        [["", "All"], ...categories.map((c) => [c, c])],
        stockGroup,
        "group",
      ) +
      `<div class="shelf">${selected
        .map((item) => {
          const guide = guideFor(item);
          const profile = profileFor(item, guide);
          return `<div class="stock-item ${item.inStock ? "" : "out"}">
        <div class="stock-card"><button data-bottle="${esc(item.id)}" aria-label="Cocktails with ${esc(item.label || item.name)}">
          ${thumbnail(item, guide)}
          <span><b>${esc(item.label || item.name)}</b><small>${esc(item.label ? item.name : item.category)}</small>${profile ? `<small class="stock-profile">${esc(profile)}</small>` : ""}
          <small class="bottle-link">Cocktails ${icon("next")}</small></span>
        </button>
        <button data-item="${esc(item.id)}" aria-label="Edit ${esc(item.label || item.name)}">${icon("note")}</button></div>
        <button role="switch" aria-checked="${item.inStock}" data-stock="${item.id}" aria-label="${esc(item.label || item.name)} in stock"><span></span>${item.inStock ? "In stock" : "Out of stock"}</button>
      </div>`;
        })
        .join(
          "",
        )}</div>${!selected.length ? `<p class="tip">No ingredients match your search. ${action("reset", "Clear filters", "", "text-icon")}</p>` : ""}${!q ? quickList() : ""}`;
  }
  function statusText(m) {
    if (m.ready) return "Ready to mix";
    if (m.missing.length === 1) return "Missing " + m.missing[0];
    return m.have + " of " + m.total + " ingredients";
  }
  function tile(rec, index) {
    const m = picks
      ? picks.all.find((row) => row.rec === rec)
      : matchMap.get(rec.id);
    const match = m?.incomplete
      ? "Recipe incomplete"
      : picks
        ? m.ready
          ? "Ready to mix"
          : m.missing.length <= 2
            ? "Missing " + m.missing.join(" + ")
            : plural(m.missing.length, "ingredient") + " missing"
        : rec.kind === "mix"
          ? "Based on " + rec.from
          : m?.ready
            ? "Ready to mix"
            : m && (page === "ideas" || m.missing.length === 1)
              ? statusText(m)
              : "";
    const classes =
      !picks && rec.kind === "mix" ? "bar-mix" : m?.ready ? "available" : "";
    return `<article class="tile" data-page="${rec.id}" style="--tone:${rec.color}">
    <a class="tile-link" href="${recipeHash(rec)}" data-open="${rec.id}" aria-label="View ${esc(rec.name)} recipe">
      <div class="tile-image">${photo(rec, "", index < 4 ? "auto" : "low")}${rec.edition ? `<small class="edition">${esc(rec.edition)}</small>` : ""}</div>
      <div class="tile-info"><h3>${esc(rec.name)}</h3>
        <p class="meta"><span>${esc(rec.menuOnly ? rec.menu.venue || "Menu" : rec.base)}</span><span>${esc(rec.menuOnly ? rec.menu.price || rec.menu.date : rec.flavors[0])}</span></p>
        ${match ? `<p class="match ${classes}">${icon(classes ? "check" : "plus")}${esc(match)}</p>` : ""}
      </div>
      <div class="tile-tags">${esc(
        rec.ingredients
          .slice(0, 3)
          .map((i) => i[0])
          .join(", "),
      )}</div>
    </a>
    ${favoriteButton(rec)}
  </article>`;
  }
  function render() {
    const q = search.value.trim(),
      flavor = $("#flavor").value,
      base = $("#base").value;
    const filter = !!(q || base || flavor);
    for (const link of $$("nav a")) {
      if (link.id === (page === "bottle" ? "bar" : page))
        link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    const inLibrary = Object.hasOwn(libraryPages, page);
    const reading = page === "books" || page === "library";
    $("#open-library").setAttribute("aria-pressed", String(inLibrary));
    const topic = page === "books" ? "Title, author or year" : "Skill or drink";
    search.placeholder = reading
      ? topic
      : page === "bar"
        ? "Search my bar"
        : "Name or ingredient";
    search.setAttribute(
      "aria-label",
      reading
        ? "Search by " + topic.toLowerCase()
        : page === "bar"
          ? "Search my bar"
          : "Search cocktails or ingredients",
    );
    $("#spotlight").hidden = page !== "explore" || filter || segment !== "all";
    $("#clear").hidden = !search.value;
    $("#collection").hidden = page === "bar" || reading;
    const study = $("#study");
    study.hidden = !inLibrary;
    if (inLibrary) {
      const markup = libraryMarkup(
        page,
        q,
        flight,
        originals.find((r) => r.id === 2),
      );
      if (study.dataset.key !== JSON.stringify([page, q, flight])) {
        study.innerHTML = markup;
        study.dataset.key = JSON.stringify([page, q, flight]);
      }
    }
    $("#bar-tools").hidden = page !== "explore" || filter;
    $("#inventory").hidden = page !== "bar";
    shell.dataset.page = page;
    intro();
    if (
      reading ||
      page === "bar" ||
      (page === "bottle" && !picks) ||
      (page === "ideas" && !active().length)
    )
      showOnline($("#discover"), { enabled: false });
    if (reading) {
      choices = classics;
      syncFavorites();
      return;
    }
    if (page === "bar") {
      choices = [];
      barView();
      syncFavorites();
      return;
    }
    const tabsArea = $("#sections");
    let heading = titles[page],
      source = all;
    tabsArea.innerHTML = "";
    if (page === "explore") {
      tabsArea.innerHTML =
        tabs(
          [
            ["all", "All cocktails"],
            ...(originals.length ? [["originals", "Originals"]] : []),
            ["classics", "Classics"],
          ],
          segment,
        ) +
        (segment === "classics"
          ? action("library", "Learn the classics", "book", "text-icon create")
          : action("create", "Create cocktail", "plus", "text-icon create"));
      if (segment === "originals") {
        source = originals;
        heading = "Originals";
      }
      if (segment === "classics") {
        source = classics;
        heading = "Classics";
      }
    } else if (page === "classics") {
      source = classics;
      const editions = [
        ["all", "All", classics.length],
        ["house", "House"],
        ["vintage", "Historical"],
        ["iba", "IBA"],
      ];
      const type = (r) =>
        r.edition === "House"
          ? "house"
          : r.edition === "IBA"
            ? "iba"
            : "vintage";
      tabsArea.innerHTML = tabs(
        editions.map(([id, label]) => [
          id,
          label,
          id === "all"
            ? classics.length
            : classics.filter((r) => type(r) === id).length,
        ]),
        segment,
      );
      if (segment !== "all")
        source = classics.filter((r) => type(r) === segment);
      source = source.slice().sort((a, b) => a.name.localeCompare(b.name));
    } else if (page === "bottle") {
      if (!picks) {
        choices = [];
        $("#collection").hidden = true;
        return;
      }
      const sections = [
        ["all", "All", "All cocktails"],
        ["ready", "Ready", "Ready to mix"],
        ["near", "1–2 missing", "Almost ready"],
        ["classics", "Classics", "Classics"],
        ["mixes", "Variations", "Bar variations"],
      ];
      const selected = sections.find(([key]) => key === segment) || sections[0];
      source = picks[selected[0]].map((m) => m.rec);
      heading = selected[2];
      if (picks.all.length) {
        tabsArea.innerHTML = tabs(
          sections.map(([key, label]) => [key, label, picks[key].length]),
          segment,
        );
      }
    } else if (page === "ideas") {
      const readyRecipes = ranked.filter((m) => m.ready).map((m) => m.rec);
      const near = ranked
        .filter((m) => m.missing.length === 1)
        .map((m) => m.rec);
      const more = ranked.filter((m) => m.missing.length > 1).map((m) => m.rec);
      source =
        { ready: readyRecipes, near, more, mixes: variations }[segment] || [];
      heading = {
        ready: "Ready to mix",
        near: "One ingredient away",
        more: "Closest matches",
        mixes: "Bar variations",
      }[segment];
      if (!active().length) {
        $("#sections").innerHTML = quickList();
        $(".toolbar").hidden =
          $("#activeFilters").hidden =
          $("#results").hidden =
          $("#empty").hidden =
            true;
        choices = [];
        syncFavorites();
        return;
      }
      tabsArea.innerHTML = tabs(
        [
          ["ready", "Ready", readyRecipes.length],
          ["near", "One away", near.length],
          ["mixes", "Variations", variations.length],
          ["more", "More", more.length],
        ],
        segment,
      );
    } else if (page === "mine") {
      source = personal;
      heading = "Your cocktails";
    } else if (page === "favorites")
      source = all.filter((r) => favorites.has(r.id));
    $(".toolbar").hidden = !!picks && !picks.all.length;
    $("#results").hidden = false;
    const results = source.filter(
      (rec) =>
        (!base || rec.base === base) &&
        (!flavor || rec.flavors.includes(flavor)) &&
        (matches(rec, q) ||
          (q &&
            stock.some(
              (i) =>
                i.label &&
                normalize(i.label).includes(normalize(q)) &&
                rec.ingredients.some(([name]) => provides(i, name)),
            ))),
    );
    showOnline($("#discover"), {
      query: q,
      bottle: !q && picks ? selectedBottle() : undefined,
      stock,
      count: results.length,
      enabled: !!q || !!(picks && segment === "all" && !filter),
    });
    choices = results;
    for (const [id, value, label] of [
      ["base", base, "Spirit"],
      ["flavor", flavor, "Flavor"],
    ]) {
      $("#" + id + "-wrap").classList.toggle("selected", !!value);
      $("#" + id + "Label").textContent = value || label;
    }
    $("#sectionTitle").textContent = q ? "Search results" : heading;
    $("#activeFilters").hidden = !filter;
    $("#reset").hidden = !results.length;
    $("#activeFilters span").textContent = [q && "“" + q + "”", base, flavor]
      .filter(Boolean)
      .join(" · ");
    $("#count").textContent = results.length;
    $("#resultStatus").textContent = plural(results.length, "cocktail");
    $("#results").innerHTML = results.map(tile).join("");
    $("#empty").hidden =
      !!results.length ||
      (!!q && !$("#discover").hidden && service.webPolicy?.() !== "off");
    if (!results.length) {
      let empty = [
        "search",
        "No matching cocktails",
        "Try another name or ingredient.",
        action("reset", "Clear filters"),
      ];
      if (!filter) {
        if (page === "favorites")
          empty = [
            "heart",
            "No favorites yet",
            "Tap the heart on a cocktail to save it here.",
            action("explore", "Explore cocktails"),
          ];
        if (page === "mine")
          empty = [
            "book",
            "Start your recipe book",
            "Create a cocktail or open a recipe and choose “Remix cocktail”.",
            action("explore", "Explore cocktails"),
          ];
        if (picks) {
          empty = picks.all.length
            ? [
                "mix",
                {
                  ready: "Nothing ready to mix",
                  near: "No cocktails missing just one or two ingredients",
                  classics: "No matching classics",
                  mixes: "No matching variations",
                }[segment],
                "See all cocktails that use this ingredient.",
                '<button class="primary" data-segment="all">Show all cocktails</button>',
              ]
            : [
                "bottle",
                "No saved recipes yet",
                service.webPolicy?.() === "off"
                  ? "Start a recipe with this bottle or enable online search in Profile."
                  : "Search online above or start a recipe with this bottle.",
                action("bottle-recipe", "Create a cocktail", "plus"),
              ];
        }
        if (page === "ideas") {
          const alternative = bestSegment();
          const labels = {
            ready: "Ready to mix",
            near: "One ingredient away",
            mixes: "Your variations",
            more: "Closest matches",
          };
          const other =
            alternative !== segment && (ranked.length || variations.length);
          empty = [
            "mix",
            segment === "ready"
              ? "No complete matches yet"
              : "No matches in this group",
            segment === "mixes"
              ? "Try a spirit and mixer, or a spirit with citrus and syrup."
              : "Add more of what’s on your shelf to find new matches.",
            other
              ? `<button class="primary" data-segment="${alternative}">${labels[alternative]}</button>`
              : action("bar", "Open my bar"),
          ];
        }
      }
      if (!ready && (page === "mine" || page === "ideas") && $("#alert").hidden)
        empty = ["bottle", "Loading your bar…", "", ""];
      $("#empty").innerHTML =
        `${icon(empty[0])}<h3>${empty[1]}</h3><p>${empty[2]}</p>${empty[3]}`;
    }
    syncFavorites();
  }
  function setView(next) {
    mode = next;
    $("#results").className = mode;
    for (const b of $$(".views button"))
      b.setAttribute("aria-pressed", String(b.id === next));
    write("layout", mode);
  }
  function reset() {
    search.value = "";
    $("#base").value = "";
    $("#flavor").value = "";
    stockGroup = "";
    render();
  }
  function clearSearch() {
    search.value = "";
    render();
  }
  function revealSearch() {
    $(".bar").classList.add("searching");
    search.focus();
  }
  function dismissSearch() {
    $(".bar").classList.remove("searching");
    search.blur();
  }
  function applyFilters() {
    render();
    shell.scrollTop = 0;
  }
  $("#grid").onclick = () => setView("grid");
  $("#list").onclick = () => setView("list");
  $("#reset").onclick = reset;
  $("#flavor").onchange = $("#base").onchange = applyFilters;
  search.oninput = applyFilters;
  $("#search").onsubmit = (e) => {
    e.preventDefault();
    search.blur();
    if (
      search.value.trim() &&
      !$("#discover").hidden &&
      !$("#collection").hidden
    )
      $("#discover [data-online]:not([hidden])")?.click();
  };
  $("#open-search").onclick = revealSearch;
  $("#clear").onclick = () => {
    clearSearch();
    search.focus();
  };
  $("#cancel").onclick = () => {
    clearSearch();
    dismissSearch();
    $("#open-search").focus();
  };

  watch(root, "click", async (e) => {
    const link = e.target.closest("button,a");
    if (
      !link ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      link.closest("#editor")
    )
      return;
    const d = link.dataset;
    if (d.flight !== undefined) {
      flight = Number(d.flight);
      render();
      $(`[data-flight="${flight}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (link.matches("nav a,.logo")) {
      e.preventDefault();
      navigate(link.id || "explore");
      return;
    }
    if (d.favorite) {
      const rec = getRec(d.favorite);
      if (rec) toggleFavorite(rec.id);
    }
    if (d.open) {
      e.preventDefault();
      openRecipe(getRec(d.open));
    }
    if (d.segment) {
      segment = d.segment;
      manuallySelected = true;
      const top = $("#sections").getBoundingClientRect().top;
      render();
      if (picks) {
        const tab = $$("#sections [data-segment]").find(
          (b) => b.dataset.segment === segment,
        );
        tab?.focus({ preventScroll: true });
        tab?.scrollIntoView({ inline: "nearest", block: "nearest" });
      }
      if (top < 0) $("#sections").scrollIntoView({ block: "start" });
    }
    if (d.group !== undefined) {
      stockGroup = d.group;
      barView();
    }
    if (d.quick) await quick(d.quick, link);
    if (d.bottle) {
      go("#bottle/" + d.bottle);
      route();
      $(".shelf-back")?.focus({ preventScroll: true });
      return;
    }
    if (d.item)
      launch(
        "ingredient",
        stock.find((i) => i.id === d.item),
      );
    if (d.stock) {
      const item = stock.find((i) => i.id === d.stock);
      link.disabled = true;
      try {
        await commit({ ...item, data: { ...item, inStock: !item.inStock } });
        render();
      } catch (err) {
        showAlert(err.message);
        link.disabled = false;
      }
    }
    if (d.add) {
      const prior = stock.find(
        (item) => !item.inStock && provides({ ...item, inStock: true }, d.add),
      );
      launch(
        "ingredient",
        prior
          ? { ...prior, inStock: true }
          : { name: matchName(d.add), category: groupFor(matchName(d.add)) },
      );
    }
    switch (d.action) {
      case "shelf":
        if (shelfPosition) history.back();
        else navigate("bar", true);
        break;
      case "bottle-recipe": {
        const item = selectedBottle();
        if (item)
          launch("recipe", {
            ingredients: [[item.label || item.name, 1, "part"]],
          });
        break;
      }
      case "menu":
        menuScan();
        break;
      case "pair":
        pairFood();
        break;
      case "find-menu":
        lookup(
          editor,
          service,
          launch,
          "research",
          [...classics, ...published, ...originals],
          stock,
          current.name,
          current.menu,
        );
        break;
      case "wine":
      case "research":
        lookup(
          editor,
          service,
          launch,
          d.action,
          [...classics, ...published, ...originals],
          stock,
        );
        break;
      case "scan":
        launch("ingredient", {}, true);
        break;
      case "ingredient":
        launch("ingredient");
        break;
      case "create":
        launch("recipe");
        break;
      case "edit":
        if (current.menuOnly) menuScan(false, current);
        else launch("recipe", current);
        break;
      case "remix":
        if (current.menuOnly) {
          const names = current.menu.listing
            .split(/[,·•;]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          launch("recipe", {
            name: current.name,
            menu: current.menu,
            inspiredBy: { id: current.id, name: current.name },
            ...(names.length &&
            names.length <= 30 &&
            names.every((n) => n.length <= 100)
              ? { ingredients: names.map((n) => [n, null, "part"]) }
              : {}),
          });
        } else launch("recipe", remixDraft(current));
        break;
      case "add-published":
        launch("recipe", {
          ...remixDraft(current),
          name: current.name,
          research: current.research,
          copyFromLibrary: true,
        });
        break;
      case "save-mix":
        launch("recipe", { ...current, photo: false });
        break;
      case "reset":
        reset();
        break;
      case "reload":
        sync();
        break;
      case "bar":
      case "ideas":
      case "library":
      case "classics":
      case "books":
      case "explore":
        navigate(d.action);
        break;
    }
  });
  watch($("#study"), "change", (e) => {
    if (e.target.id === "partSize")
      $("#partResult").innerHTML = partMeasures(
        getRec(103),
        Number(e.target.value),
      );
  });
  function measured(ing) {
    const amount = Number($("#recipePartSize", dialog)?.value);
    return amount && (!ing[2] || ing[2] === "part")
      ? measure([ing[0], ing[1] * amount, "ml"], servings)
      : measure(ing, servings);
  }
  function updateServings() {
    $("#servingCount").textContent = servings;
    $("#fewer").disabled = servings <= 1;
    $("#more").disabled = servings >= 24;
    $$(".qty", dialog).forEach((el, i) => {
      el.textContent = measured(current.ingredients[i]);
    });
    $("#servingLabel").textContent = servings === 1 ? "Serving" : "Servings";
  }
  function matchDetail(rec) {
    const item = selectedBottle();
    const m = assess(rec, stock, item);
    const haveLabels = m.rows.map((r) => r.item?.label).filter(Boolean);
    const addMissing = (name) =>
      item && m.rows.some((row) => row.selected && row.name === name)
        ? `<button class="chip" data-item="${esc(item.id)}">${icon("note")}Restock ${esc(item.label || name)}</button>`
        : `<button class="chip" data-add="${esc(name)}" aria-label="Add ${esc(name)} to my bar">${icon("plus")}${esc(name)}</button>`;
    return `<div class="stock-detail">
    <div class="match ${m.ready ? "available" : ""}">${icon(m.ready ? "check" : "bottle")}${m.ready ? "Ready to mix" : m.have + " of " + m.total + " in my bar"}</div>
    ${haveLabels.length ? `<p>Use ${esc([...new Set(haveLabels)].join(", "))}</p>` : ""}
    ${m.incomplete ? "<p>Some measures or instructions are missing.</p>" : ""}
    ${m.missing.length ? `<p>Missing ingredients</p><div class="chips">${m.missing.map(addMissing).join("")}</div>` : ""}
    ${rec.garnish ? `<p>${m.garnishMissing.length ? "Optional garnish missing · " + esc(m.garnishMissing.join(", ")) : "Garnish in stock"}</p>` : ""}
  </div>`;
  }
  function showRecipe(rec) {
    current = rec;
    servings = 1;
    const guidance = guidanceCard(rec, originals);
    const hasPhotoSource = (rec.menuOnly || rec.scanSource) && rec.photo;
    const source =
      rec.inspiredBy &&
      all.find((r) => String(r.id) === rec.inspiredBy.id && r.id !== rec.id);
    const credit = rec.inspiredBy
      ? `<p class="remix-credit">Inspired by ${
          source
            ? `<button type="button" class="text-icon" id="remix-source">${esc(source.name)} ${icon("next")}</button>`
            : esc(rec.inspiredBy.name)
        }</p>`
      : "";
    const selected = selectedBottle();
    const match = picks?.all.find((m) => m.rec.id === rec.id);
    const ingredientName = (name, index) =>
      match?.rows[index].selected && selected?.label && selected.label !== name
        ? `${esc(name)}<small class="chosen-label">${esc(selected.label)}</small>`
        : esc(name);

    dialog.style.setProperty("--tone", rec.color);
    dialog.innerHTML = `
    <div class="recipe-body">
      <div class="dialog-buttons">
        <div class="eyebrow">${bucketName(rec)} <span></span> ${esc(rec.base)}</div>
        ${favoriteButton(rec)}
        <button class="circle close" aria-label="Close recipe" autofocus>${icon("close")}</button>
      </div>
      <div class="recipe-art">
        ${photo(rec, rec.name)}
        ${hasPhotoSource ? `<button class="view-card text-icon menu-photo-link">${icon("camera")}${rec.menuOnly ? "View menu" : "View photo"}</button>` : ""}
        ${!rec.kind ? `<button class="view-card text-icon">${icon("card")}Original card</button>` : ""}
      </div>
      <div class="detail">
        <div class="detail-head">
          <h2 id="recipeTitle">${esc(rec.name)}</h2>
          ${credit}
          ${menuInfo(rec.menu, !rec.menuOnly)}
          ${rec.description ? `<p class="recipe-description" dir="auto">${esc(rec.description)}</p>` : ""}
          ${photoInfo(rec.scanSource)}
          ${journalInfo(rec.journal)}
          ${rec.kind === "published" ? action("add-published", "Add to my recipes", "plus", "text-icon recipe-edit") : rec.kind === "recipe" ? action("edit", rec.menuOnly ? "Edit menu entry" : "Edit cocktail", "note", "text-icon recipe-edit") : rec.kind === "mix" ? action("save-mix", "Save to my recipes", "plus", "text-icon recipe-edit") : ""}
        </div>
        ${rec.menuOnly ? `<div class="menu-follow"><p class="helper">Find a published recipe or build your own version from this listing. Both save separately.</p>${action("find-menu", "Find a recipe", "search")}</div>` : ""}
        <div class="row scale" ${rec.menuOnly ? "hidden" : ""}>
          <h3>Ingredients</h3>
          <div class="buttons">
            <span id="servingLabel">Serving</span>
            <div class="stepper">
              <button class="plain-icon" id="fewer" aria-label="Decrease servings">${icon("minus")}</button>
              <output id="servingCount" aria-label="Serving count">1</output>
              <button class="plain-icon" id="more" aria-label="Increase servings">${icon("plus")}</button>
            </div>
          </div>
        </div>
        ${
          rec.ingredients.some(([, n, u = "part"]) => n && u === "part")
            ? `<label class="pour-setting">1 part
         <select id="recipePartSize" aria-label="Volume per part"><option value="">Show parts</option>${[10, 15, 20, 25, 30].map((n) => `<option value="${n}">${n} ml</option>`).join("")}</select></label>`
            : ""
        }
        <ul class="ingredients" ${rec.menuOnly ? "hidden" : ""}>
          ${rec.ingredients.map(([name], i) => `<li><label><input type="checkbox"><span class="check">${icon("check")}</span><span class="ing-name">${ingredientName(name, i)}</span><span class="qty"></span></label></li>`).join("")}
        </ul>
        ${
          rec.ingredients.some(([, n, u]) => n && (!u || u === "part"))
            ? `<details class="measures">
          <summary>${icon("info")}How to measure parts</summary>
          <p>Pick one measure for a part and use it throughout. If 1 part is a small jigger, ½ part is half that jigger. Adjust servings to multiply the amounts and keep the same measure.</p>
        </details>`
            : ""
        }
        ${guidance?.note ? `<p class="recipe-note">${esc(guidance.note)}${guidance.id === 4 ? ' <a target="_blank" rel="noopener noreferrer" href="https://www.poison.org/articles/activated-charcoal">Poison Control</a>' : ""}</p>` : ""}
        <div class="finish" ${rec.menuOnly ? "hidden" : ""}>
          ${rec.garnish ? `<div><b>Garnish</b><span>${esc(rec.garnish)}</span></div>` : ""}
          ${rec.glass ? `<div><b>Glass</b><span>${esc(rec.glass)}</span></div>` : ""}
        </div>
        ${rec.menuOnly ? "" : `<h3>${rec.kind === "recipe" ? "Method" : "Suggested method"}</h3><p class="method" dir="auto">${esc(rec.method || "Not listed on the original.")}</p>`}
        ${references(rec.research, rec.attribution)}
        ${rec.menuOnly ? "" : matchDetail(rec) + foodMarkup(rec)}
        ${connections(rec, getRec, picks ? picks.mixes.filter((m) => m.ready).map((m) => m.rec) : variations)}
        <div class="bottom">
          ${action("remix", rec.menuOnly ? "Build my version" : "Remix cocktail", "mix", "text-icon")}
          <button id="note" class="text-icon" ${rec.kind === "mix" ? "hidden" : ""} aria-expanded="false" aria-controls="noteBody">${icon("note")}My notes</button>
        </div>
        <div id="noteBody" hidden>
          <textarea id="notes" aria-label="My notes" placeholder="Add a tasting note or your own twist…" rows="3" maxlength="3000"></textarea>
          <p role="status" id="noteStatus">Saved on this device</p>
        </div>
      </div>
    </div>`;
    syncFavorites();
    updateServings();
    if ($("#recipePartSize")) $("#recipePartSize").onchange = updateServings;
    $("#fewer").onclick = () => {
      servings = Math.max(1, servings - 1);
      updateServings();
    };
    $("#more").onclick = () => {
      servings = Math.min(24, servings + 1);
      updateServings();
    };
    if (source)
      $("#remix-source", dialog).onclick = () => {
        if (page === "bottle" && !getRec(source.id)) {
          // The remix may use a bottle absent from the original.
          go(
            "#recipe/" + (source.kind === "recipe" ? source.id : slug(source)),
            true,
            !!history.state?.cocktailRecipe,
          );
          route();
        } else openRecipe(source);
      };
    $("#notes").value = read(noteKey(rec.id), "");
    const privateNotes = rec.kind === "recipe" && !$("#notes").value;
    if (privateNotes) $("#note").removeAttribute("aria-controls");
    $("#notes").oninput = (e) => {
      const ok = write(noteKey(rec.id), e.target.value);
      $("#noteStatus").textContent = ok
        ? "Saved on this device"
        : "Saved for this session only";
    };
    $("#note").onclick = () => {
      if (privateNotes) {
        if (rec.menuOnly) menuScan(false, { ...rec, focusJournal: true });
        else launch("recipe", { ...rec, focusJournal: true });
        return;
      }
      const panel = $("#noteBody");
      panel.hidden = !panel.hidden;
      $("#note").setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) {
        $("#notes").focus({ preventScroll: true });
        panel.scrollIntoView({ block: "nearest" });
      }
    };
    if (hasPhotoSource)
      $(".menu-photo-link").onclick = () => {
        const image = $("img", original);
        image.src = rec.photo;
        image.alt = "Original photo · " + rec.name;
        original.showModal();
      };
    if (!rec.kind)
      $(".view-card").onclick = async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = "Opening…";
        try {
          const src = await service.card(rec.id);
          if (signal.aborted || !dialog.open || current !== rec) return;
          const img = $("img", original);
          img.alt = "Original card for " + rec.name;
          img.src = src;
          await img.decode();
          if (!signal.aborted && dialog.open && current === rec)
            original.showModal();
        } catch {
          btn.textContent = "Try card again";
        } finally {
          btn.disabled = false;
          if (btn.textContent === "Opening…")
            btn.innerHTML = icon("card") + "Original card";
        }
      };
    $(".close", dialog).onclick = closeRecipe;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $(".detail").scrollTop = 0;
  }

  function openRecipe(rec) {
    if (!rec) return;
    go(
      recipeHash(rec),
      dialog.open,
      dialog.open ? !!history.state?.cocktailRecipe : true,
    );
    showRecipe(rec);
  }
  function closeRecipe() {
    if (history.state?.cocktailRecipe) history.back();
    else {
      go(linkTo(page), true);
      route();
    }
  }
  function route(force = false) {
    if (original.open) original.close();
    const [p, key, drink] = hash.slice(1).split("/");
    const next = Object.hasOwn(titles, p) ? p : "explore";
    const nextBottle = next === "bottle" ? key || "" : "";
    const name = next === "bottle" ? drink : key;
    if (next !== page || nextBottle !== bottleId || force === true) {
      if (page === "bar" && nextBottle) {
        shelfPosition = {
          group: stockGroup,
          query: search.value,
          top: shell.scrollTop,
        };
      }
      const savedShelf = page === "bottle" && next === "bar" && shelfPosition;
      const previousId = bottleId;
      if (next !== "bottle") shelfPosition = null;
      page = next;
      bottleId = nextBottle;
      refreshPicks();
      if (previousId || nextBottle) loadFilters();
      segment = page === "ideas" ? bestSegment() : "all";
      manuallySelected = false;
      dismissSearch();
      reset();
      if (savedShelf) {
        stockGroup = savedShelf.group;
        search.value = savedShelf.query;
        if (search.value) $(".bar").classList.add("searching");
        render();
        $$("[data-bottle]")
          .find((el) => el.dataset.bottle === previousId)
          ?.focus({ preventScroll: true });
      }
      shell.scrollTop = savedShelf?.top || 0;
    }
    const rec =
      name &&
      (page === "bottle"
        ? getRec(name)
        : [...all, ...variations].find((r) => recordSlug(r) === name));
    if (rec) {
      showRecipe(rec);
      return;
    }
    if (dialog.open) dialog.close();
    current = null;
  }
  function navigate(next, replace = false) {
    if (replace || next !== page || current) go(linkTo(next), replace);
    route(true);
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    closeRecipe();
  };
  for (const el of [dialog, original]) {
    el.addEventListener("click", (e) => {
      if (e.target !== el) return;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        if (el === original) original.close();
        else closeRecipe();
      }
    });
  }
  for (const btn of $$("button", original))
    btn.onclick = () => original.close();
  watch(window, "hashchange", () => {
    if (location.pathname === "/cocktail" && hash !== location.hash) {
      hash = location.hash;
      if (editor.open) editor.close();
      route();
    }
  });
  watch(window, "popstate", () => {
    if (location.pathname !== "/cocktail") return;
    hash = location.hash;
    if (editor.open) editor.close();
    route();
  });
  $("#back-cellar").onclick = service.back;
  $(".skip").onclick = (e) => {
    e.preventDefault();
    $(
      Object.hasOwn(libraryPages, page)
        ? "#study"
        : page === "bar"
          ? "#inventory"
          : "#collection",
    ).scrollIntoView();
  };
  watch(window, "keydown", (e) => {
    if (dialog.open || editor.open || e.ctrlKey || e.metaKey || e.altKey)
      return;
    if (
      e.key === "Escape" &&
      (root.activeElement === search ||
        $(".bar").classList.contains("searching"))
    ) {
      e.preventDefault();
      clearSearch();
      dismissSearch();
      return;
    }
    if (e.composedPath()[0]?.matches?.("input,select,textarea")) return;
    if (e.key === "/") {
      e.preventDefault();
      revealSearch();
      return;
    }
    if (
      !$("#spotlight").hidden &&
      !shell.scrollTop &&
      ["ArrowLeft", "ArrowRight"].includes(e.key)
    )
      feature(slide + (e.key === "ArrowRight" ? 1 : -1));
  });
  watch(document, "visibilitychange", () => {
    if (!document.hidden && !editor.open && !dialog.open) sync();
  });
  watch(window, "online", sync);
  feature(0, false);
  setView(mode);
  loadFilters();
  route(true);
  sync();
  const refresh = setInterval(
    () => {
      if (!document.hidden && !editor.open) sync();
    },
    45 * 60 * 1000,
  );
  return () => {
    controller.abort();
    clearInterval(refresh);
    clearTimeout(toastTimer);
    for (const el of [original, dialog, editor]) if (el.open) el.close();
  };
}
