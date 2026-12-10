import { CHORDS, CHORD_GROUPS, REFERENCE_ROOTS, chordGroup, referenceChord } from "./theory.mjs";
import { byId, button, element } from "./dom.mjs";

const columns = ["和弦级数", "组成音", "距根音的音程", "单八度音位"];

function octaveStrip(tones) {
  const strip = element("div", "octave-strip");
  const active = new Map(tones.map(tone => [tone.pitch, tone.label]));
  const ordered = REFERENCE_ROOTS.filter(key => active.has(key.pitch)).map(key => active.get(key.pitch));
  strip.setAttribute("role", "img");
  strip.setAttribute("aria-label", "单八度内由低到高：" + ordered.join("、"));
  for (const key of REFERENCE_ROOTS) {
    const present = active.has(key.pitch);
    const cell = element("span", present ? "octave-key in-chord" : "octave-key", active.get(key.pitch) ?? key.label);
    cell.setAttribute("aria-hidden", "true");
    strip.append(cell);
  }
  return strip;
}

function chordRow(type, root) {
  const { symbol, tones } = referenceChord(type, root);
  const row = element("tr");
  const title = element("th", "ref-chord");
  title.scope = "row";
  title.append(element("strong", "", symbol), element("span", "", type.zh + "和弦"));
  const notes = element("td", "ref-notes", tones.map(tone => tone.label).join(" · "));
  notes.dataset.label = columns[1];
  const intervals = element("td", "ref-formula");
  intervals.dataset.label = columns[2];
  for (const tone of tones) intervals.append(element("span", "formula-tone", tone.interval));
  const octave = element("td", "ref-octave");
  octave.dataset.label = columns[3];
  octave.append(octaveStrip(tones));
  row.append(title, notes, intervals, octave);
  return row;
}

export function initReference() {
  const filter = byId("reference-groups");
  const rootSelect = byId("reference-root");
  let active = "all";
  for (const group of [{ id: "all", name: "全部" }, ...CHORD_GROUPS]) {
    const control = button("", group.name);
    control.dataset.group = group.id;
    filter.append(control);
  }
  REFERENCE_ROOTS.forEach(root => {
    const option = element("option", "", root.roman);
    option.value = String(root.pitch);
    rootSelect.append(option);
  });
  function render() {
    for (const control of filter.children) control.setAttribute("aria-pressed", String(control.dataset.group === active));
    const result = document.createDocumentFragment();
    for (const group of CHORD_GROUPS.filter(group => active === "all" || group.id === active)) {
      const section = element("section", "ref-section");
      const heading = element("h2", "", group.name);
      const table = element("table");
      table.setAttribute("aria-label", group.name + "音程构成");
      const head = table.createTHead().insertRow();
      for (const column of columns) {
        const th = element("th", "", column);
        th.scope = "col";
        head.append(th);
      }
      const body = table.createTBody();
      const root = REFERENCE_ROOTS[Number(rootSelect.value)];
      for (const type of CHORDS.filter(type => chordGroup(type) === group.id)) body.append(chordRow(type, root));
      section.append(heading);
      if (group.id === "added") section.append(element("p", "ref-note", "add9 由三和弦加一个大九度构成。属九、大九和小九和弦都保留七度音。"));
      section.append(table);
      result.append(section);
    }
    byId("reference-content").replaceChildren(result);
  }
  filter.addEventListener("click", event => {
    const control = event.target.closest("[data-group]");
    if (!control || control.dataset.group === active) return;
    active = control.dataset.group;
    render();
  });
  rootSelect.addEventListener("change", render);
  render();
}
