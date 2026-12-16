import { guideFor, lookupNeeded, searchTerm } from "./ingredient-catalog.js";
import { esc, icon } from "./format.js";

export function pictureFor(item, guide = guideFor(item)) {
  if (item.photo) return { src: item.photo, personal: true };
  if (guide?.exact) return guide;
  const web = item.research?.thumbnail;
  if (web)
    return {
      src: web.url,
      paper: true,
      source: web.source,
      credit: "Mr Liquor",
      title: web.title,
    };
  return guide;
}

export function thumbnail(item, guide = guideFor(item)) {
  const picture = pictureFor(item, guide);
  const symbol =
    item.category === "Garnishes"
      ? "leaf"
      : ["Mixers", "Juices", "Syrups", "Bitters & extras"].includes(
            item.category,
          )
        ? "drop"
        : "bottle";
  if (!picture) return `<span class="thumb ${symbol}">${icon(symbol)}</span>`;
  const fallback = guide && guide.src !== picture.src ? guide.src : "";
  return `<span class="thumb ${picture.personal ? "user-art" : "reference-art"} ${picture.paper ? "paper" : ""}"><img src="${esc(picture.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-stock-photo data-fallback="${esc(fallback)}" data-paper="${!!guide?.paper}">${icon(symbol)}</span>`;
}

// Handle expired private media or unavailable catalog images without a broken-image mark.
export function onPhotoError(e) {
  const img = e.target;
  if (!img.matches?.("img[data-stock-photo]")) return;
  if (img.dataset.fallback) {
    img.parentElement.classList.remove("user-art");
    img.parentElement.classList.add("reference-art");
    img.parentElement.classList.toggle("paper", img.dataset.paper === "true");
    img.src = img.dataset.fallback;
    img.dataset.fallback = "";
  } else {
    img.parentElement.classList.remove("reference-art", "paper", "user-art");
    img.remove();
  }
}

export function guidePanel(item) {
  const guide = guideFor(item),
    photo = pictureFor(item, guide);
  if (!guide && !photo?.title) return "";
  const credit = photo?.source
    ? `<a href="${esc(photo.source)}" target="_blank" rel="noreferrer noopener">${photo === guide && !guide.exact ? "Example photo" : "Photo"} · ${esc(photo.credit)} ↗</a>`
    : "";
  const title = guide?.profile || photo.title;
  return `<div class="guide-panel">${photo?.personal ? "" : thumbnail(item, guide)}<div><b>${esc(title)}</b>${guide?.tip ? `<p>${esc(guide.tip)}</p>` : ""}${credit}</div></div>`;
}

// Only consider saved ingredients. No keystrokes, photos, other bottles or
// recipe data leave the browser during automatic research.
export function createEnricher(service, getStock, notify, signal) {
  const queued = new Map(),
    results = new Map();
  let running = 0;
  const keyFor = (item) => JSON.stringify([item.name, item.label]);
  function current(id, key) {
    const row = getStock().find((s) => s.id === id);
    return !signal.aborted &&
      row &&
      keyFor(row) === key &&
      lookupNeeded(row) &&
      service.autoResearch()
      ? row
      : null;
  }
  async function run(id, key) {
    try {
      const first = current(id, key);
      if (!first) return;
      if (!results.has(key))
        results.set(
          key,
          service.research("ingredient", searchTerm(first), {
            automatic: true,
            label: first.label,
            withPhoto: !first.photo,
          }),
        );
      const data = await results.get(key);
      if (!data?.sources?.length) return;
      const item = current(id, key);
      if (!item) return;
      const stored = await service.saveResearch(item, data);
      const now = current(id, key);
      if (now && now.revision === item.revision && stored) notify(now, data);
    } catch {
      /* Offline or no match. Editing and manual research stay available. */
    }
  }
  const seen = new Set();
  function drain() {
    if (signal.aborted) return;
    while (running < 2 && queued.size) {
      const [id, key] = queued.entries().next().value;
      queued.delete(id);
      running++;
      void run(id, key).finally(() => {
        running--;
        drain();
      });
    }
  }
  return (items) => {
    if (signal.aborted || !service.autoResearch()) return;
    for (const item of items) {
      if (!lookupNeeded(item)) continue;
      const key = keyFor(item);
      const attempt = JSON.stringify([item.id, item.revision, key]);
      if (seen.has(attempt)) continue;
      seen.add(attempt);
      queued.set(item.id, key);
    }
    drain();
  };
}
