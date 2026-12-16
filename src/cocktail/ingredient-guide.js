import { guideFor, lookupNeeded, searchTerm } from "./ingredient-catalog.js";
import { esc, icon } from "./format.js";

// Only a verified product can supersede a scan. A type example (say, some
// other maker's rum) must never replace the actual bottle.
function verifiedBottle(item, guide) {
  if (guide?.product) return guide;
  const web = item.research?.thumbnail;
  if (!web) return null;
  return {
    src: web.url,
    paper: true,
    product: true,
    source: web.source,
    credit: new URL(web.source).hostname.replace(/^www\./, ""),
    title: web.title,
  };
}

export function pictureFor(item, guide = guideFor(item)) {
  const scan = item.photo ? { src: item.photo, personal: true } : null;
  if (scan && item.photoMode === "scan") return scan;
  if (item.photoMode === "clean" && item.cleanThumb)
    return { src: item.cleanThumb, paper: true, cleaned: true };
  return verifiedBottle(item, guide) || scan || guide;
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
  const backup = picture.personal
    ? verifiedBottle(item, guide) || guide
    : item.photo
      ? { src: item.photo, personal: true }
      : guide;
  const fallback = backup && backup.src !== picture.src ? backup.src : "";
  return `<span class="thumb ${picture.personal ? "user-art" : "reference-art"} ${picture.paper ? "paper" : ""}"><img src="${esc(picture.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-stock-photo data-fallback="${esc(fallback)}" data-private="${!!backup?.personal}" data-paper="${!!backup?.paper}">${icon(symbol)}</span>`;
}

export function onPhotoError(e) {
  const img = e.target;
  if (!img.matches?.("img[data-stock-photo]")) return;
  if (img.dataset.fallback) {
    const personal = img.dataset.private === "true";
    img.parentElement.classList.toggle("user-art", personal);
    img.parentElement.classList.toggle("reference-art", !personal);
    img.parentElement.classList.toggle("paper", img.dataset.paper === "true");
    img.src = img.dataset.fallback;
    img.dataset.fallback = "";
  } else {
    img.parentElement.classList.remove("reference-art", "paper", "user-art");
    img.remove();
  }
}

export function profileFor(item, guide = guideFor(item)) {
  return (
    (guide?.product && guide.profile) ||
    item.research?.profile ||
    guide?.profile ||
    ""
  );
}
export function guidePanel(item) {
  const guide = guideFor(item),
    bottle = verifiedBottle(item, guide);
  const selected = pictureFor(item, guide);
  const example = !item.photo && !bottle && guide && !guide.exact;
  const photo = selected?.personal ? bottle : selected;
  const license = photo?.license
    ? ` <a href="https://creativecommons.org/licenses/by-sa/${esc(photo.license)}/" target="_blank" rel="noopener noreferrer">CC BY-SA ${esc(photo.license)}</a>`
    : "";
  const credit = photo?.source
    ? `<a href="${esc(photo.source)}" target="_blank" rel="noreferrer noopener">${example ? "Example photo" : "Photo"} · ${esc(photo.credit)} ↗</a>${license}`
    : "";
  const title =
    profileFor(item, guide) ||
    photo?.title ||
    (photo?.cleaned ? "Cleaned thumbnail" : "");
  const picture = photo
    ? thumbnail(
        { ...item, photoMode: photo.cleaned ? "clean" : "bottle" },
        guide,
      )
    : "";
  const panel =
    title || picture
      ? `<div class="guide-panel">${picture}<div><b>${esc(title)}</b>${guide?.tip ? `<p>${esc(guide.tip)}</p>` : ""}${credit}</div></div>`
      : "";
  if (!item.photo) return panel;
  const choice = (mode, title, active) =>
    `<button type="button" class="shelf-choice" data-photo-mode="${mode}" aria-pressed="${!!active}">${title}</button>`;
  const choices =
    bottle || item.cleanThumb
      ? `<div class="shelf-choice-row" role="group" aria-label="Photo shown in My bar"><span>In My bar</span>
      ${bottle ? choice("bottle", "Bottle photo", selected?.product) : ""}
      ${item.cleanThumb ? choice("clean", "Cleaned", selected?.cleaned) : ""}
      ${choice("scan", "My photo", selected?.personal)}
    </div>`
      : "";
  const clean =
    !bottle && !item.cleanThumb
      ? `<button type="button" class="text-icon clean-scan" data-clean-photo>${icon("mix")}Clean background with AI</button>`
      : "";
  return panel + choices + clean;
}

// Only consider saved ingredients. No keystrokes, photos, other bottles or
// recipe data leave the browser during automatic research.
export function createEnricher(service, getStock, notify, signal) {
  const queued = new Map(),
    results = new Map();
  let running = 0;
  const keyFor = (item) =>
    JSON.stringify([item.name, item.label, item.photoMode === "scan"]);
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
      // A pre-existing description is independent of a missing bottle photo.
      // Avoid paying for another AI answer just to complete its thumbnail.
      const photoOnly = !!first.research;
      const requestKey = JSON.stringify([key, photoOnly]);
      if (!results.has(requestKey))
        results.set(
          requestKey,
          service.research("ingredient", searchTerm(first), {
            automatic: true,
            label: first.label,
            withPhoto: first.photoMode !== "scan",
            photoOnly,
          }),
        );
      const result = await results.get(requestKey);
      const item = current(id, key);
      if (!item || !result || result.disabled) return;
      if (item.research && !result.thumbnail) return;
      const data = item.research
        ? { ...item.research, thumbnail: result.thumbnail }
        : result;
      if (!data.sources?.length) return;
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
