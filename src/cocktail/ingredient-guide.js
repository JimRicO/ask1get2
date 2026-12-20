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
  const cleaned = cleanPicture(item);
  if (item.photoMode === "clean" && cleaned) return cleaned;
  return verifiedBottle(item, guide) || cleaned || scan || guide;
}

function cleanPicture(item) {
  return item.cleanThumb
    ? { src: item.cleanThumb, paper: true, cleaned: true }
    : null;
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
    ? verifiedBottle(item, guide) || cleanPicture(item) || guide
    : picture.product && item.cleanThumb
      ? cleanPicture(item)
      : item.photo
        ? { src: item.photo, personal: true }
        : guide;
  const fallback = backup && backup.src !== picture.src ? backup.src : "";
  return `<span class="thumb ${picture.personal ? "user-art" : "reference-art"} ${picture.paper ? "paper" : ""}"><img src="${esc(picture.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-stock-photo data-product-id="${picture.product ? esc(item.id || "") : ""}" data-fallback="${esc(fallback)}" data-private="${!!backup?.personal}" data-paper="${!!backup?.paper}">${icon(symbol)}</span>`;
}

export function onPhotoError(e, onBroken) {
  const img = e.target;
  if (!img.matches?.("img[data-stock-photo]")) return;
  if (img.dataset.fallback) {
    const id = img.dataset.productId;
    if (id) onBroken?.(id, img.getAttribute("src"));
    img.dataset.productId = "";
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
  const photo = selected?.personal ? bottle || cleanPicture(item) : selected;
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

// Keep photo work separate from parallel name lookups. Identically named
// entries may share a lookup, but each photo needs its own private result.
export function createCutoutQueue({
  cut,
  save,
  getStock,
  notify,
  signal,
  now = Date.now,
}) {
  const attempts = new Map();
  let tail = Promise.resolve();
  function eligible(item, broken) {
    if (
      signal.aborted ||
      !save ||
      !item?.photo ||
      item.kind !== "ingredient" ||
      item.cleanThumb ||
      ["scan", "clean"].includes(item.photoMode)
    )
      return false;
    const product = verifiedBottle(item, guideFor(item));
    return broken ? product?.src === broken : !product;
  }
  return function request(item, broken) {
    if (!eligible(item, broken)) return;
    const { id, revision, photo, label, name } = item;
    const last = attempts.get(id);
    if (
      last?.revision === revision &&
      last.photo === photo &&
      last.until > now()
    )
      return;
    const attempt = { revision, photo, until: Infinity };
    attempts.set(id, attempt);
    const current = () => {
      const row = getStock().find((x) => x.id === id);
      return row?.revision === revision &&
        row.photo === photo &&
        row.name === name &&
        row.label === label &&
        eligible(row, broken)
        ? row
        : null;
    };
    tail = tail.then(async () => {
      try {
        if (!current()) return;
        const thumbnail = await cut(photo);
        const row = current();
        if (!row || !thumbnail || !(await save(row, thumbnail))) return;
        const latest = current();
        if (latest) notify(latest, thumbnail);
      } catch {
        // A blocked download, an ambiguous image or a concurrent edit
        // leaves the original untouched. A later visit can try again.
      } finally {
        attempt.until = now() + 5 * 60_000;
      }
    });
  };
}

// Only saved names go to the catalog. The original image, recipe and
// tasting notes are never part of an automatic thumbnail request.
export function createEnricher(
  service,
  getStock,
  notify,
  signal,
  now = Date.now,
) {
  const queued = new Map(),
    pending = new Map(),
    attempts = new Map();
  let running = 0;
  function plan(item) {
    if (!item || !lookupNeeded(item)) return null;
    const auto = service.autoResearch();
    const photoOnly = !!item.research || !auto;
    // Some scans put the entire product (even a one-word brand) in name.
    const named = !!item.label?.trim() || !!item.photo;
    const withPhoto =
      (service.autoPhotos?.() ?? auto) &&
      (named || auto) &&
      !["scan", "clean"].includes(item.photoMode);
    if (!withPhoto && photoOnly) return null;
    const query = searchTerm(item);
    const options = {
      automatic: true,
      label: item.label,
      withPhoto,
      photoOnly,
    };
    return {
      query,
      options,
      key: JSON.stringify([item.name, item.photoMode, options]),
    };
  }
  function current(id, key) {
    if (signal.aborted) return null;
    const row = getStock().find((s) => s.id === id);
    return plan(row)?.key === key ? row : null;
  }
  async function run(id, { key, query, options }) {
    const original = current(id, key);
    if (!original) return;
    try {
      // Share only in-flight work. A timeout or empty result must never
      // suppress the bottle for the lifetime of this session.
      if (!pending.has(key))
        pending.set(
          key,
          service
            .research("ingredient", query, options)
            .finally(() => pending.delete(key)),
        );
      const result = await pending.get(key);
      const item = current(id, key);
      if (!item || !result || result.disabled) return;
      let data = result;
      if (options.photoOnly) {
        const { thumbnail } = result;
        if (!thumbnail) return;
        const prior = item.research ?? {
          summary: thumbnail.title,
          sources: [thumbnail.source],
        };
        data = { ...prior, thumbnail };
      }
      if (!data.sources?.length) return;
      const stored = await service.saveResearch(item, data);
      const latest = current(id, key);
      if (latest && latest.revision === item.revision && stored)
        notify(latest, data);
    } catch {
      /* Offline or no match. Editing and manual research stay available. */
    } finally {
      const latest = getStock().find((row) => row.id === id);
      if (
        !signal.aborted &&
        latest &&
        latest.revision === original.revision &&
        latest.photo === original.photo
      )
        service.needCutout?.(latest);
    }
  }
  function drain() {
    if (signal.aborted) return;
    while (running < 2 && queued.size) {
      const [id, job] = queued.entries().next().value;
      queued.delete(id);
      running++;
      void run(id, job).finally(() => {
        running--;
        drain();
      });
    }
  }
  return (items) => {
    if (signal.aborted || globalThis.navigator?.onLine === false) return;
    for (const item of items) {
      const job = plan(item);
      if (!job) {
        service.needCutout?.(item);
        continue;
      }
      const attempt = JSON.stringify([
        item.revision,
        item.name,
        item.label,
        item.photoMode,
      ]);
      const last = attempts.get(item.id);
      if (last?.attempt === attempt && last.until > now()) continue;
      attempts.set(item.id, { attempt, until: now() + 5 * 60_000 });
      queued.set(item.id, job);
    }
    drain();
  };
}
