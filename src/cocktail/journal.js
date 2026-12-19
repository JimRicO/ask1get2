import { esc, icon } from "./format.js";
import { journalData } from "./contracts";

const labels = {
  venue: "Bar or restaurant",
  location: "City and country",
  date: "Date of discovery",
  creator: "Bartender or creator",
  origin: "Origin or source",
  price: "Price",
};
export function websiteField(name, label, value) {
  return `<label class="field">${esc(label)}<input type="text" inputmode="url" name="${esc(name)}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="2048" placeholder="example.com" value="${esc(value)}"></label>`;
}
export function journalFields(value = {}, menu = false, open = false) {
  const input = (key, type = "text", max = 180) =>
    `<label class="field">${labels[key]}<input name="journal-${key}" maxlength="${max}" type="${type}" dir="auto" value="${esc(value[key])}"></label>`;
  return `<details class="journal-fields" ${open ? "open" : ""}>
  <summary>${icon("note")}Origin &amp; personal notes ${icon("down")}</summary>
  <p class="helper">Optional · Private to your account</p>
  ${menu ? "" : input("venue") + input("location") + '<div class="fields">' + input("date", "date") + input("price", "text", 45) + "</div>"}
  ${input("creator")}${input("origin", "text", 250)}${menu ? "" : websiteField("journal-link", "Website", value.link)}
  <label class="field">My rating<select name="journal-rating"><option value="">Not rated</option>${[1, 2, 3, 4, 5].map((n) => '<option value="' + n + '" ' + (value.rating === n ? "selected" : "") + ">" + "★".repeat(n) + " · " + n + "/5</option>").join("")}</select></label>
  <label class="field">Personal notes<textarea name="journal-notes" dir="auto" rows="4" maxlength="3000" placeholder="What did you taste? What would you change next time?">${esc(value.notes)}</textarea></label>
 </details>`;
}
export function journalValue(el) {
  const fields = {};
  for (const input of el.querySelectorAll('[name^="journal-"]')) {
    const key = input.name.slice("journal-".length),
      v = input.value.trim();
    if (v) fields[key] = key === "rating" ? Number(v) : v;
  }
  if (!Object.keys(fields).length) return undefined;
  const result = journalData.safeParse(fields);
  if (!result.success)
    throw Error(
      result.error.issues.some((issue) => issue.path[0] === "link")
        ? "Enter a website like example.com."
        : "Check the date and notes.",
    );
  return result.data;
}
export function journalInfo(entry) {
  if (!entry) return "";
  const details = [entry.venue, entry.location, entry.date, entry.price]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  return `<section class="journal-info">
 <div class="eyebrow">My journal ${entry.rating ? " · " + "★".repeat(entry.rating) : ""}</div>
 ${details ? '<p dir="auto">' + details + "</p>" : ""}
 ${entry.creator ? "<p>By " + esc(entry.creator) + "</p>" : ""}
 ${entry.origin ? '<p dir="auto">' + esc(entry.origin) + "</p>" : ""}
 ${entry.link ? '<a href="' + esc(entry.link) + '" target="_blank" rel="noreferrer noopener">View source ↗</a>' : ""}
 ${entry.notes ? '<p class="personal-note" dir="auto">' + esc(entry.notes) + "</p>" : ""}
 </section>`;
}
