import { esc, icon } from "./format.js";
import { bindPhotoInput, preparePhoto } from "./photos.js";
import { readPhoto, scanControls } from "./photo-draft.js";
import { journalFields, journalValue, websiteField } from "./journal.js";
import { readLines, menuRecord, menuKey, localDate } from "./menu.js";

function field(name, label, value = "", max = 180, type = "text") {
  return `<label class="field">${esc(label)}<input type="${type}" name="${name}" value="${esc(value)}" maxlength="${max}"></label>`;
}
export function openMenu(
  editor,
  {
    food = false,
    reference,
    existing = [],
    commit,
    finish,
    onDishes,
    signal,
    service,
    onReading,
    initial,
  },
) {
  const original = reference?.menu;
  const taken = new Set(
    existing
      .filter((r) => r.menuOnly && r.id !== reference?.id)
      .map((r) => menuKey(r.menu)),
  );
  const owner = new AbortController();
  const close = () => {
    owner.abort();
    editor.close();
  };
  let busy = false,
    photo,
    reviewed = "",
    version = 0,
    changed = false;
  const label = food ? "dish" : "cocktail";
  editor.innerHTML = `<form id="entry-form" class="menu-form">
  <div class="form-title"><h2 id="formTitle">${reference ? "Edit menu entry" : food ? "Scan food menu" : "Scan cocktail menu"}</h2>
    <button type="button" class="circle close" aria-label="Close menu">${icon("close")}</button></div>
  <div class="form-content">
    ${
      reference
        ? ""
        : `<section class="menu-capture">
       <input type="file" accept="image/*" capture="environment" hidden id="capture"><input id="upload" type="file" accept="image/*" hidden>
       <div class="tool-row"><button type="button" class="secondary" id="menu-camera">${icon("camera")}Scan page</button><button type="button" class="text-icon" id="menu-photo">Choose photo</button></div>
       <p class="helper">Scan one page or column at a time. Check names, prices and line breaks.</p>
       ${scanControls()}
       <img id="menu-preview" alt="Menu page" hidden>
       <div role="status" class="scan-status"></div>
     </section>
     <label class="field">Menu text<textarea name="raw" rows="5" placeholder="${food ? "Tuna tartare | ginger, lime | 18" : "Pandan Highball | rum, pandan liqueur, lime | $18"}"></textarea></label>
     <div class="tool-row"><button type="button" class="secondary" id="read-lines">Review text</button><button type="button" class="text-icon" id="append-line">${icon("plus")}Add ${label}</button></div>`
    }
    ${
      food
        ? ""
        : `<section class="menu-reference"><h3>Menu reference</h3>
      ${field("venue", "Bar or restaurant", original?.venue)}
      <div class="fields">${field("location", "Location", original?.location)}${field("date", "Date", original?.date || localDate(), 10, "date")}</div>
      ${websiteField("link", "Menu website (optional)", original?.url)}
      ${reference ? "" : '<label class="check-row" id="keep-photo" hidden><input type="checkbox" name="photo" checked> Keep a private copy of this menu photo</label>'}
     </section>`
    }
    <div class="tool-row selection" hidden><b></b><button type="button" class="text-icon" id="select-all">Select all</button></div>
    <div id="menu-lines"></div>
    ${reference ? '<button class="text-icon danger" type="button" id="delete-menu">Delete menu entry</button><button type="button" class="secondary danger" id="confirm-menu" hidden>Confirm deletion</button>' : ""}
  </div>
  <footer><p role="alert" id="form-error" hidden></p><div id="normal-actions">
    <button class="text-icon cancel" type="button">Cancel</button>
    <button class="primary" id="menu-save" type="submit" disabled>${food ? "Find pairings" : reference ? "Save changes" : "Save selected"}</button>
  </div></footer></form>`;
  const form = editor.querySelector("form"),
    find = (s) => form.querySelector(s),
    rows = find("#menu-lines"),
    save = find("#menu-save");
  const active = () =>
    !signal.aborted && !owner.signal.aborted && form.isConnected && editor.open;
  const message = (t) => {
    find("#form-error").textContent = t;
    find("#form-error").hidden = !t;
  };
  const exit = () => {
    if (!busy) {
      close();
      if (changed) finish();
    }
  };
  editor.oncancel = (e) => {
    e.preventDefault();
    exit();
  };
  editor.onclose = () => owner.abort();
  signal.addEventListener("abort", () => owner.abort(), {
    once: true,
    signal: owner.signal,
  });
  find(".close").onclick = find(".cancel").onclick = exit;
  const checkboxes = () =>
    Array.from(rows.querySelectorAll("input[type=checkbox]:not(:disabled)"));
  const stale = () => !reference && reviewed !== form.elements.raw.value;
  function refresh() {
    const inputs = checkboxes(),
      n = inputs.filter((i) => i.checked).length;
    find(".selection").hidden = !inputs.length || !!reference;
    find(".selection b").textContent = n + " of " + inputs.length + " selected";
    find("#select-all").textContent =
      n === inputs.length ? "Clear selection" : "Select all";
    save.disabled = busy || !n || stale();
    if (!reference)
      save.textContent = food
        ? "Find pairings"
        : n
          ? "Save selected (" + n + ")"
          : "Save selected";
  }
  function append(item = {}, checked = false) {
    const el = document.createElement("fieldset");
    el.className = "menu-line";
    el.innerHTML = `<label class="check-row" ${reference ? "hidden" : ""}><input type="checkbox" aria-label="Select ${label} ${rows.children.length + 1}" ${checked ? "checked" : ""}> ${food ? "Pair this dish" : "Save this cocktail"}</label>
      <div class="menu-name">${field("title", food ? "Dish" : "Cocktail", item.title, food ? 400 : 100)}${field("price", "Price", item.price, 45)}</div>
      <label class="field">Ingredients and description<textarea name="listing" rows="2" maxlength="2000">${esc(item.listing)}</textarea></label>
      ${food ? "" : journalFields(reference?.journal, true, reference?.focusJournal)}
      <small class="row-status" role="status"></small>`;
    rows.append(el);
    refresh();
  }
  rows.onchange = refresh;
  rows.oninput = () => {
    version++;
  };
  find("#select-all").onclick = () => {
    const list = checkboxes();
    const on = list.some((i) => !i.checked);
    list.forEach((i) => (i.checked = on));
    refresh();
  };
  function review() {
    reviewed = form.elements.raw.value;
    const items = readLines(reviewed);
    rows.replaceChildren();
    items.forEach((item) => append(item));
    refresh();
    message(
      items.length
        ? ""
        : "Paste the menu text or add a " + label + " manually.",
    );
  }
  function showMenu(result, jpeg) {
    const status = find(".scan-status");
    const preview = find("#menu-preview");
    photo = preview.src = jpeg;
    preview.hidden = false;
    if (!food) {
      find("#keep-photo").hidden = false;
      if (!form.elements.venue.value)
        form.elements.venue.value = result.venue || "";
      if (!form.elements.location.value)
        form.elements.location.value = result.location || "";
    }
    const items = result.rows.map((item) => ({
      ...item,
      listing: [
        ...new Set([item.listing, item.translation].filter(Boolean)),
      ].join(" · "),
    }));
    form.elements.raw.value = reviewed =
      result.text ||
      items
        .map((i) => [i.title, i.listing, i.price].filter(Boolean).join(" | "))
        .join("\n");
    rows.replaceChildren();
    items.forEach((i) => append(i));
    refresh();
    status.textContent =
      "Review the transcription and select the entries below. " +
      (result.uncertain || "");
    if (!items.length)
      message(
        "No text detected. Try a closer photo, paste text or add a line.",
      );
  }
  if (reference) {
    append(original, true);
    find("#delete-menu").onclick = () => {
      find("#confirm-menu").hidden = false;
      find("#delete-menu").hidden = true;
    };
    find("#confirm-menu").onclick = async () => {
      if (busy) return;
      busy = true;
      try {
        await commit({
          kind: "delete",
          id: reference.id,
          revision: reference.revision,
        });
        if (active()) {
          close();
          finish();
        }
      } catch (error) {
        message(error.message);
      } finally {
        busy = false;
      }
    };
  } else {
    form.elements.raw.oninput = () => {
      refresh();
      message(
        rows.children.length && stale()
          ? "Use Review text to update the list before saving."
          : "",
      );
    };
    find("#append-line").onclick = () => {
      if (stale()) review();
      append({}, true);
      message("");
      rows.lastElementChild.querySelector("[name=title]").focus();
    };
    find("#read-lines").onclick = review;
    let scanId = 0;
    const receive = async (file) => {
      if (busy || !active()) return;
      if (
        (form.elements.raw.value || rows.children.length) &&
        !window.confirm(
          "Replace the current page and its unsaved selections with a new scan?",
        )
      )
        return;
      const id = ++scanId;
      rows.replaceChildren();
      reviewed = form.elements.raw.value = "";
      refresh();
      message("");
      photo = undefined;
      const status = find(".scan-status"),
        preview = find("#menu-preview");
      status.textContent = "Preparing page…";
      preview.hidden = true;
      if (!food) find("#keep-photo").hidden = true;
      const start = version;
      try {
        const { jpeg, canvas } = await preparePhoto(file);
        if (!active() || id !== scanId) return;
        preview.src = photo = jpeg;
        preview.hidden = false;
        if (!food) find("#keep-photo").hidden = false;
        const result = await readPhoto(
          { jpeg, canvas },
          {
            service,
            mode: food ? "food" : "menu",
            signal: owner.signal,
            localOnly: form.elements.localOnly.checked,
            progress: (text) => {
              if (active() && id === scanId) status.textContent = text;
            },
          },
        );
        if (!active() || id !== scanId) return;
        if (!result) throw Error("No text detected. Try a closer crop.");
        if (
          form.elements.raw.value ||
          rows.children.length ||
          busy ||
          start !== version
        ) {
          status.textContent =
            "You edited the text while scanning. Your changes were kept.";
          return;
        }
        if (result.kind !== "menu" && !food) {
          const journal = {
            venue: form.elements.venue.value || result.venue,
            location: form.elements.location.value || result.location,
            date: form.elements.date.value,
            link: form.elements.link.value,
          };
          owner.abort();
          onReading(
            result,
            form.elements.photo.checked ? jpeg : undefined,
            journal,
          );
          return;
        }
        showMenu(result, jpeg);
      } catch (error) {
        if (active() && id === scanId)
          status.textContent =
            (error?.message || "Couldn’t read this page.") +
            " You can also paste the text.";
      }
    };
    bindPhotoInput(find("#menu-camera"), find("#capture"), receive);
    bindPhotoInput(find("#menu-photo"), find("#upload"), receive);
    if (initial) showMenu(initial.result, initial.photo);
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy || stale()) return;
    const selected = checkboxes()
      .filter((i) => i.checked)
      .map((i) => i.closest("fieldset"));
    if (!selected.length) return;
    const value = (key, el = form) =>
      el.querySelector('[name="' + key + '"]').value.trim();
    const rowsToSave = selected.map((el) => ({
      el,
      title: value("title", el),
      price: value("price", el),
      listing: value("listing", el),
    }));
    if (rowsToSave.some((i) => !i.title))
      return message("Enter a name for every selection.");
    if (food) {
      close();
      onDishes(
        rowsToSave.map((r) => [r.title, r.listing].filter(Boolean).join(" · ")),
      );
      return;
    }
    let records;
    try {
      const url = value("link");
      const ids = new Set(taken);
      records = rowsToSave.map(({ el, title, price, listing }) => {
        const data = menuRecord({
          title,
          price,
          listing,
          date: value("date"),
          venue: value("venue"),
          location: value("location"),
          url: url || undefined,
        });
        const journal = journalValue(el);
        if (journal) data.journal = journal;
        const key = menuKey(data.menu);
        if (ids.has(key)) throw Error("duplicate");
        ids.add(key);
        return { el, data, key };
      });
    } catch (err) {
      return message(
        err.message === "duplicate"
          ? "A selection is already saved for this venue and date. Deselect it or check the name."
          : "Check the date, names (up to 100 characters) and menu website.",
      );
    }
    busy = true;
    message("");
    const image = photo && form.elements.photo?.checked ? photo : undefined;
    const fields = [
      ...form.querySelectorAll(
        "button:enabled, input:enabled, textarea:enabled",
      ),
    ];
    for (const input of fields) input.disabled = true;
    try {
      for (const [i, { el, data, key }] of records.entries()) {
        if (!active()) return;
        save.textContent = "Saving " + (i + 1) + " of " + records.length + "…";
        await commit({
          kind: "recipe",
          id: reference?.id || crypto.randomUUID(),
          revision: reference?.revision || 0,
          data,
          image,
        });
        changed = true;
        taken.add(key);
        el.disabled = true;
        el.querySelector(".row-status").textContent = "Saved";
      }
      if (active()) {
        close();
        finish();
      }
    } catch (error) {
      message(
        error.message +
          " Already saved entries are marked. Retry the remaining selections.",
      );
    } finally {
      busy = false;
      for (const input of fields)
        if (!input.closest("fieldset:disabled")) input.disabled = false;
      refresh();
    }
  };
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  if (reference?.focusJournal) find('[name="journal-notes"]').focus();
}
