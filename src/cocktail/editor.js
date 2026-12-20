import { guideFor, searchTerm } from "./ingredient-catalog.js";
import { guidePanel } from "./ingredient-guide.js";
import {
  groupFor,
  groups,
  ingredientNames as options,
  units,
  recognize,
} from "./bar.js";
import { normalize } from "./recipes.js";
import { journalFields, journalValue } from "./journal.js";
import {
  readPhoto,
  photoInfo,
  reviewMarkup,
  setupReview,
} from "./photo-draft.js";
import { menuInfo } from "./menu.js";
import { references } from "./lookup.js";
import { bindPhotoInput, preparePhoto, cleanedThumbnail } from "./photos.js";

import { esc, icon, photoURL } from "./format.js";

export function makeEditor(root, service) {
  const editor = root.querySelector("#editor");
  const find = (s) => editor.querySelector(s);
  const list = (values, selected) =>
    values
      .map(
        (v) =>
          `<option${v === selected ? " selected" : ""} value="${esc(v)}">${esc(v)}</option>`,
      )
      .join("");
  const input = (
    id,
    title,
    value = "",
    placeholder = "",
    extra = "",
    max = 100,
  ) =>
    `<label class="field">${title}<input id="${id}" name="${id}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${max}" ${extra}></label>`;
  const note = (s) => `<span class="optional">${s}</span>`;
  const addPhoto = (recipe, item) => `<section class="photo-upload">
  <div class="preview" ${item.photo ? "" : "hidden"}><img alt="Selected photo" ${item.photo ? `src="${photoURL(item)}"` : ""}><button type="button" class="circle" id="remove-photo" aria-label="Remove photo">${icon("close")}</button></div>
  ${recipe ? "" : `<div id="ingredient-guide">${guidePanel(item)}</div>`}
  <div class="upload-options">
    <button type="button" class="secondary camera-btn" id="camera">${icon("camera")}${recipe ? "Take photo" : "Scan photo"}</button>
    <button type="button" class="text-icon" id="browse">Choose photo</button>
    <input type="file" hidden accept="image/*" capture="environment" id="capture">
    <input type="file" hidden accept="image/*" id="upload">
  </div>
  <p id="read-status" role="status">${recipe && (item.id || item.ingredients) ? (item.scanSource ? "Original photo · remove to save just the text." : "Optional photo of your finished cocktail.") : "Photograph a recipe, cocktail menu or bottle. Review the details before saving."}</p>
</section>`;

  function ingredientFields(item, scan) {
    return `${addPhoto(false, item)}
    ${scan ? '<button type="button" id="manual-bottle" class="text-icon">Enter a bottle manually</button>' : ""}
    <div class="bottle-fields" ${scan ? "hidden" : ""}>
    <div class="fields">
      ${input("name", "Ingredient", item.name, "Gin, lime, lavender syrup…", 'list="names" autocomplete="off" required')}
      <label class="field">Category<select id="category" name="category">${list(Object.keys(groups), item.category || "Other")}</select></label>
    </div>
    <datalist id="names">${list(options)}</datalist>
    ${input("label", "Brand or bottle name " + note("Optional"), item.label, "Hendrick’s, house blend…")}
    ${service.autoPhotos?.() ? '<p class="helper">My bar looks up the bottle by name after saving. If there’s no match, it removes the background on this device. Your original stays private.</p>' : ""}
    <div class="research-block">
      <button class="text-icon" type="button" id="research">${icon("search")}Research on the web</button>
      <div id="research-info" role="status">${references(item.research)}</div>
    </div>
    <label class="check-row"><input type="checkbox" name="inStock" ${item.inStock === false ? "" : "checked"}> In stock</label>
    <p class="helper">Only items in stock count toward suggestions.</p></div>`;
  }

  function ingredientRow(
    [name = "", qty = 1, unit = "part"] = [],
    scanned = false,
  ) {
    const optional =
      unit.startsWith("To ") || unit === "For foam" || unit === "Not listed";
    return `<div class="ingredient-line">
    <input list="names" autocomplete="off" class="ing" placeholder="Ingredient" value="${esc(name)}" maxlength="100" aria-label="Ingredient name" required>
    <input class="amount" type="number" min="0.0001" max="10000" step="0.0001" inputmode="decimal" value="${qty ?? ""}" placeholder="Qty" aria-label="Amount" ${optional ? "disabled" : "required"}>
    <select class="unit" aria-label="Unit">${list(scanned ? [...units, "Not listed"] : units, unit)}</select>
    <button type="button" class="plain-icon" aria-label="Remove ingredient">${icon("close")}</button>
  </div>`;
  }

  function recipeFields(item, stock) {
    const available = [
      ...new Set(stock.filter((i) => i.inStock).map((i) => i.name)),
    ];
    return `${item.inspiredBy ? `<p class="helper remix-origin">Inspired by <strong>${esc(item.inspiredBy.name)}</strong></p>` : ""}
    ${menuInfo(item.menu, true)}
    ${input("name", "Cocktail name", item.name, "Give your cocktail a name", "required")}
    ${item.research ? `<div class="draft-source"><p class="helper">Check the measures and method before saving.</p>${references(item.research)}</div>` : ""}
    ${item.scanSource ? `<label class="field">Description<textarea name="description" dir="auto" maxlength="500">${esc(item.description)}</textarea></label>${journalFields(item.journal)}${photoInfo(item.scanSource)}${reviewMarkup(item)}` : ""}
    ${addPhoto(true, item)}
    <div class="fields">
      ${input("baseName", "Base", item.base, "First ingredient", 'list="bases"')}
      <datalist id="bases">${list([...groups.Spirits, "Wine", "Alcohol-free", "Other"])}</datalist>
      ${input("flavorName", "Flavors", item.flavors?.join(", "), "Fresh, spicy…", 'list="flavors"', 814)}
      <datalist id="flavors">${list(["Fresh", "Citrusy", "Sweet", "Dry", "Creamy", "Spicy", "Fruity", "Bittersweet", "Herbal", "Bold", "Bubbly", "Savory", "Coffee"])}</datalist>
    </div>
    <div class="recipe-lines">
      <h3>Ingredients</h3><p class="helper">For one serving. Use decimals for fractions, like 0.5 for ½.</p>
      ${available.length ? `<div class="from-bar"><span>From my bar</span>${available.map((n) => `<button type="button" class="chip" data-select="${esc(n)}">${icon("plus")}${esc(n)}</button>`).join("")}</div>` : ""}
      <datalist id="names">${list([...new Set([...available, ...options])])}</datalist>
      <div id="lines">${(item.ingredients || [[]]).map((row) => ingredientRow(row, !!item.scanSource)).join("")}</div>
      <button type="button" class="text-icon" id="add-line">${icon("plus")}Add ingredient</button>
    </div>
    <div class="fields">
      ${input("garnish", "Garnish " + note("Optional"), item.garnish, "Lemon twist", 'list="garnishes"')}
      <datalist id="garnishes">${list([...groups.Garnishes, ...available])}</datalist>
      ${input("glass", "Glass " + note("Optional"), item.glass, "Coupe", 'list="glasses"')}
      <datalist id="glasses">${list(["Coupe", "Wine glass", "Rocks glass", "Martini glass", "Highball glass", "Flute", "Goblet", "Copper mug"])}</datalist>
    </div>
    <label class="field">Method<textarea name="method" maxlength="3000" placeholder="How do you make it?" ${item.scanSource ? "" : "required"}>${esc(item.method)}</textarea></label>
    ${item.scanSource ? "" : `<label class="field">Description ${note("Optional")}<textarea name="description" maxlength="500" placeholder="What makes this drink special?">${esc(item.description)}</textarea></label>${journalFields(item.journal)}`}`;
  }

  function setupRows(scanned) {
    const lines = find("#lines");
    const refresh = () => {
      find("#add-line").disabled = lines.children.length >= 30;
      for (const b of lines.querySelectorAll("button"))
        b.disabled = lines.children.length === 1;
    };
    function add(name) {
      const empty =
        name &&
        Array.from(lines.querySelectorAll(".ing")).find((i) => !i.value.trim());
      if (empty) {
        empty.value = name;
        empty.closest(".ingredient-line").querySelector(".amount").focus();
        return;
      }
      if (lines.children.length >= 30) return;
      lines.insertAdjacentHTML("beforeend", ingredientRow([name], scanned));
      refresh();
      lines.lastElementChild.querySelector(name ? ".amount" : ".ing").focus();
    }
    find("#add-line").onclick = () => add("");
    lines.onclick = (e) => {
      if (e.target.closest("button") && lines.children.length > 1)
        e.target.closest(".ingredient-line").remove();
      refresh();
    };
    editor
      .querySelectorAll("[data-select]")
      .forEach((b) => (b.onclick = () => add(b.dataset.select)));
    lines.onchange = (e) => {
      if (!e.target.matches(".unit")) return;
      const amount = e.target.previousElementSibling;
      amount.disabled =
        e.target.value.startsWith("To ") ||
        e.target.value === "For foam" ||
        e.target.value === "Not listed";
      amount.required = !amount.disabled;
      if (amount.disabled) amount.value = "";
      else if (!amount.value && !scanned) amount.value = 1;
      if (scanned) lines.dispatchEvent(new Event("input", { bubbles: true }));
    };
    refresh();
  }

  return function edit({
    kind,
    item = {},
    stock = [],
    scan = false,
    onReading,
    save,
    remove,
  }) {
    const recipe = kind === "recipe";
    const editing = item.kind === kind && item.id;
    const remix =
      recipe &&
      !editing &&
      !item.copyFromLibrary &&
      (item.inspiredBy || item.onlineRemix);
    const title = recipe
      ? editing
        ? "Edit cocktail"
        : remix
          ? "Remix cocktail"
          : item.scanSource
            ? "Review cocktail"
            : "Create cocktail"
      : editing
        ? "Edit ingredient"
        : scan
          ? "Scan a photo"
          : "Add ingredient";
    editor.innerHTML = `<form id="entry-form" autocomplete="off">
    <div class="form-title"><h2 id="formTitle">${title}</h2><button type="button" class="circle close" aria-label="Close editor">${icon("close")}</button></div>
    <div class="form-content">${recipe ? recipeFields(item, stock) : ingredientFields(item, scan)}</div>
    <footer>
      <div id="form-error" role="alert" hidden></div>
      <div id="normal-actions">
        ${editing ? `<button type="button" class="text-icon danger" id="remove">${icon("trash")}Delete</button>` : `<button type="button" id="cancel-edit" class="text-icon">Cancel</button>`}
        <button class="primary" id="save-entry" ${scan ? "hidden" : ""}>${editing ? "Save changes" : remix ? "Save remix" : recipe ? (item.scanSource ? "Add to my recipes" : "Save cocktail") : "Add to my bar"}</button>
      </div>
      <div id="confirm-actions" hidden><p>Delete this ${recipe ? "cocktail" : "ingredient"} and its photo?</p><button type="button" id="keep" class="text-icon">Keep</button><button class="secondary danger" id="confirm-delete" type="button">Delete</button></div>
    </footer>
  </form>`;
    const form = find("form");
    let research = item.research;
    let photoMode = item.photoMode,
      cleanThumb = item.cleanThumb;
    let image = item.newPhoto ? item.photo : undefined,
      controller,
      working = false,
      processing = false,
      categoryPicked = false;
    const feedback = find("#form-error");
    const message = (text) => {
      feedback.hidden = !text;
      feedback.textContent = text;
    };
    const id = editing ? item.id : crypto.randomUUID();
    const close = () => {
      if (!working) {
        controller?.abort();
        editor.close();
      }
    };
    find(".close").onclick = close;
    if (!editing) find("#cancel-edit").onclick = close;
    editor.oncancel = (e) => {
      if (working) e.preventDefault();
    };
    let showGuide = () => {};
    const handlers = new AbortController();
    editor.onclose = () => {
      controller?.abort();
      handlers.abort();
    };
    const revealBottle = () => {
      find(".bottle-fields").hidden = false;
      find("#save-entry").hidden = false;
      if (find("#manual-bottle")) find("#manual-bottle").hidden = true;
      if (scan) find("#formTitle").textContent = "Review bottle";
    };
    if (scan)
      find("#manual-bottle").onclick = () => {
        revealBottle();
        find("#name").focus();
      };
    function formula() {
      return {
        name: find("#name").value.trim(),
        method: form.elements.method.value.trim(),
        scanSource: item.scanSource,
        ingredients: [...form.querySelectorAll(".ingredient-line")].map(
          (row) => {
            const qty = row.querySelector(".amount");
            return [
              row.querySelector(".ing").value.trim(),
              qty.disabled ? null : Number(qty.value),
              row.querySelector(".unit").value,
            ];
          },
        ),
      };
    }
    if (recipe) {
      setupRows(!!item.scanSource);
      setupReview(
        form,
        item,
        stock,
        service,
        handlers.signal,
        formula,
        (value) => {
          research = value;
        },
      );
    } else {
      const researchButton = find("#research"),
        output = find("#research-info");
      const draft = () => ({
        name: find("#name").value.trim(),
        label: find("#label").value.trim(),
        category: find("#category").value,
        photo: image === undefined ? item.photo : image,
        photoMode,
        cleanThumb,
        research,
      });
      const query = () => searchTerm(draft());
      showGuide = () => {
        find("#ingredient-guide").innerHTML = guidePanel(draft());
      };
      find("#ingredient-guide").onclick = async (e) => {
        const button = e.target.closest("button");
        if (!button || working || processing) return;
        if (button.dataset.photoMode) {
          photoMode = button.dataset.photoMode;
          showGuide();
          find('[data-photo-mode="' + photoMode + '"]')?.focus({
            preventScroll: true,
          });
          return;
        }
        if (!button.hasAttribute("data-clean-photo")) return;
        const source = draft().photo;
        if (!source) return;
        controller?.abort();
        controller = new AbortController();
        const { signal } = controller;
        busy(true);
        message("");
        button.disabled = true;
        status.textContent = "Cleaning a copy of your photo…";
        try {
          const copy = await cleanedThumbnail(source, service.clean, signal);
          if (
            signal.aborted ||
            !form.isConnected ||
            !editor.open ||
            draft().photo !== source
          )
            return;
          cleanThumb = copy;
          photoMode = "clean";
          showGuide();
          status.textContent =
            "Review the cleaned thumbnail, then save. Your original photo is kept.";
        } catch {
          if (!signal.aborted && form.isConnected)
            status.textContent =
              "Couldn’t clean this photo. Your original is unchanged.";
        } finally {
          if (!signal.aborted && form.isConnected) {
            busy(false);
            button.disabled = false;
          }
        }
      };
      editor.addEventListener(
        "ingredient-cutout",
        (e) => {
          if (
            id !== e.detail.id ||
            !editor.open ||
            !form.isConnected ||
            image !== undefined ||
            cleanThumb
          )
            return;
          cleanThumb = e.detail.cleanThumb;
          showGuide();
        },
        { signal: handlers.signal },
      );
      editor.addEventListener(
        "ingredient-research",
        (e) => {
          const details = draft();
          if (
            !form.isConnected ||
            !editor.open ||
            working ||
            (research &&
              (research.thumbnail || !e.detail.research.thumbnail)) ||
            id !== e.detail.id ||
            details.name !== item.name ||
            details.label !== item.label
          )
            return;
          research = research
            ? { ...research, thumbnail: e.detail.research.thumbnail }
            : e.detail.research;
          output.innerHTML = references(research);
          showGuide();
        },
        { signal: handlers.signal },
      );
      const clearResearch = () => {
        research = undefined;
        output.replaceChildren();
        showGuide();
      };
      find("#label").addEventListener("input", clearResearch);
      find("#name").addEventListener("input", clearResearch);
      researchButton.onclick = async () => {
        const term = query();
        if (!term) {
          output.textContent = "Enter a bottle, brand or ingredient first.";
          find("#name").focus();
          return;
        }
        researchButton.disabled = true;
        output.textContent = "Looking up " + term + "…";
        try {
          const details = draft();
          const result = await service.research("ingredient", term, {
            label: details.label,
            withPhoto: !guideFor(details)?.exact,
          });
          if (!form.isConnected || !editor.open || term !== query()) return;
          if (result?.disabled) {
            output.textContent =
              "Web research is turned off in Profile. Enable it there to search.";
            return;
          }
          if (result) {
            if (
              research &&
              result.thumbnail &&
              result.summary === result.thumbnail.title
            )
              research = { ...research, thumbnail: result.thumbnail };
            else
              research = {
                ...result,
                thumbnail: result.thumbnail ?? research?.thumbnail,
              };
          }
          showGuide();
          if (research) output.innerHTML = references(research);
          else
            output.textContent =
              "No source found. Try a more specific bottle name.";
        } catch {
          output.textContent =
            "Web search is unavailable. You can still save your ingredient.";
        } finally {
          researchButton.disabled = false;
        }
      };
      find("#category").onchange = () => {
        categoryPicked = true;
      };
      find("#name").oninput = (e) => {
        if (!categoryPicked) find("#category").value = groupFor(e.target.value);
      };
      find("#name").onchange = (e) => {
        const entered = e.target.value.trim(),
          match = recognize(entered);
        if (
          match?.label &&
          [match.label, match.label + " " + match.name]
            .map(normalize)
            .includes(normalize(entered)) &&
          !find("#label").value
        ) {
          find("#label").value = entered;
          e.target.value = match.name;
          if (!categoryPicked) find("#category").value = match.category;
          showGuide();
        }
      };
    }

    const preview = find(".preview"),
      status = find("#read-status");
    const busy = (state) => {
      processing = state;
      find("#save-entry").disabled = state || working;
      if (!recipe) find("#research").disabled = state;
      preview.classList.toggle("reading", state && !recipe);
    };
    const clearPhoto = () => {
      controller?.abort();
      image = null;
      cleanThumb = undefined;
      photoMode = undefined;
      showGuide();
      preview.hidden = true;
      busy(false);
      preview.querySelector("img").removeAttribute("src");
      status.textContent = recipe
        ? "Add a photo or save without one."
        : "Scan another label or enter the details below.";
      message("");
    };
    find("#remove-photo").onclick = clearPhoto;
    async function receive(file, fromLibrary) {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      busy(true);
      message("");
      status.textContent = "Preparing photo…";
      try {
        const prepared = await preparePhoto(file);
        if (signal.aborted || !form.isConnected || !editor.open) return;
        image = prepared.jpeg;
        cleanThumb = undefined;
        // A deliberate replacement from the library pins the selected photo.
        photoMode = fromLibrary && item.photo ? "scan" : undefined;
        showGuide();
        preview.hidden = false;
        preview.querySelector("img").src = image;
        if (
          recipe &&
          (editing ||
            item.ingredients ||
            (find("#name").value.trim() && form.elements.method.value.trim()))
        ) {
          status.textContent = "Photo ready.";
          return;
        }
        const before = [find("#name").value, find("#label")?.value];
        const progress = (text) => {
          if (!signal.aborted && form.isConnected) status.textContent = text;
        };
        let match;
        try {
          match = await readPhoto(prepared, {
            service,
            mode: editing ? "bottle" : "auto",
            signal,
            progress,
          });
        } catch {
          progress(
            recipe
              ? "Photo ready. Enter the details below or try a clearer page."
              : "Couldn’t read the photo. Enter the details manually or try again.",
          );
          return;
        }
        if (signal.aborted || !form.isConnected || !editor.open) return;
        if (!match) {
          progress(
            recipe
              ? "Photo ready. Enter the recipe below."
              : "No clear match. Try a closer photo or enter a bottle manually.",
          );
          return;
        }
        if (
          !editing &&
          (match.kind === "cocktail" || match.kind === "menu" || recipe)
        ) {
          const hasDraft = !!(
            find("#name").value.trim() ||
            find("#label")?.value.trim() ||
            (recipe &&
              [
                ...form.querySelectorAll(
                  ".ing,textarea,#baseName,#flavorName,#glass,#garnish",
                ),
              ].some((el) => el.value.trim()))
          );
          if (
            hasDraft &&
            !window.confirm(
              "Open the detected " +
                (match.kind === "cocktail" ? "cocktail" : match.kind) +
                " instead of your unsaved draft?",
            )
          ) {
            progress("Photo added. Your entries were kept.");
            return;
          }
          const journal = recipe ? journalValue(form) : undefined;
          handlers.abort();
          onReading(match, prepared.jpeg, journal);
          return;
        }
        if (match.kind === "bottle") {
          revealBottle();
          if (
            before[0] === find("#name").value &&
            before[1] === find("#label").value
          ) {
            research = undefined;
            find("#research-info").replaceChildren();
            find("#name").value = match.name;
            find("#label").value = match.label;
            find("#category").value =
              match.category === "Other"
                ? groupFor(match.name)
                : match.category;
            categoryPicked = false;
            showGuide();
          }
          status.textContent =
            "Possible match · " +
            [match.label, match.name].filter(Boolean).join(" · ") +
            ". Check the details below.";
        }
      } catch (err) {
        if (!signal.aborted && form.isConnected) {
          status.textContent =
            "Choose another file or continue without a photo.";
          message(err.message);
        }
      } finally {
        if (!signal.aborted && form.isConnected) busy(false);
      }
    }
    for (const [btn, file] of [
      ["#camera", "#capture"],
      ["#browse", "#upload"],
    ]) {
      bindPhotoInput(find(btn), find(file), receive);
    }

    function confirmMode(confirm) {
      find("#normal-actions").hidden = confirm;
      find("#confirm-actions").hidden = !confirm;
    }
    async function submit(action) {
      if (working || processing) return;
      message("");
      working = true;
      const enabled = [
        ...form.querySelectorAll("button,input,select,textarea"),
      ].filter((el) => !el.disabled);
      enabled.forEach((el) => (el.disabled = true));
      const button = find("#save-entry"),
        oldText = button.textContent;
      button.textContent = "Saving…";
      try {
        await action();
        editor.close();
      } catch (err) {
        message(err.message);
      } finally {
        working = false;
        enabled.forEach((el) => (el.disabled = false));
        button.textContent = oldText;
      }
    }
    if (editing) {
      find("#remove").onclick = () => confirmMode(true);
      find("#keep").onclick = () => confirmMode(false);
      find("#confirm-delete").onclick = () => submit(() => remove(item));
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!find("#confirm-actions").hidden || working || processing) return;
      const values = Object.fromEntries(new FormData(form));
      for (const key in values) values[key] = values[key].trim();
      if (!values.name) return message("Enter a name.");
      let data;
      if (recipe) {
        const { ingredients } = formula();
        if (ingredients.some(([n]) => !n))
          return message("Give each ingredient a name.");
        if (!values.method && !item.scanSource)
          return message("Describe how to make this cocktail.");
        const { name, method, description, glass, garnish } = values;
        const flavors =
          values.flavorName === item.flavors?.join(", ")
            ? item.flavors
            : values.flavorName
                .split(",")
                .map((f) => f.trim())
                .filter(Boolean);
        if (flavors.length > 8 || flavors.some((f) => f.length > 100))
          return message(
            "Enter up to 8 flavors, with at most 100 characters each.",
          );
        let journal;
        try {
          journal = journalValue(form);
        } catch (err) {
          return message(err.message);
        }
        data = {
          name,
          ...(journal ? { journal } : {}),
          ...(item.scanSource ? { scanSource: item.scanSource } : {}),
          base: values.baseName || ingredients[0][0],
          ingredients,
          method,
          description,
          glass,
          garnish,
          flavors: flavors.length ? flavors : ["House recipe"],
          ...(item.menu ? { menu: item.menu } : {}),
          ...(item.inspiredBy ? { inspiredBy: item.inspiredBy } : {}),
        };
      } else {
        const { name, label, category } = values;
        const same = stock.find(
          (i) =>
            i.id !== id &&
            normalize(i.name) === normalize(name) &&
            normalize(i.label) === normalize(label),
        );
        if (same)
          return message(
            same.inStock
              ? "Already in your bar. Use a different bottle name to add another."
              : "Already in your bar. Switch it back to in stock.",
          );
        data = {
          name,
          label,
          category,
          inStock: !!values.inStock,
          photoMode,
          cleanThumb,
        };
      }
      if (research) data.research = research;
      submit(() =>
        save({ id, kind, revision: editing ? item.revision : 0, data, image }),
      );
    };
    if (!editor.open) editor.showModal();
    editor.scrollTop = 0;
    if (scan) {
      find("#camera").focus();
    } else if (item.focusJournal) {
      find(".journal-fields").open = true;
      find('[name="journal-notes"]').focus();
    } else if (item.newPhoto) find(".close").focus({ preventScroll: true });
    else find("#name").focus();
  };
}
