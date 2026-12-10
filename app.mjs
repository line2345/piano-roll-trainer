import {
  CHORDS, CHORD_GROUPS, LEVELS, MIDDLE_C, NOTES, chordGroup, chordName, chordVoicing,
  degreeVoicing, intervalNames, isCorrect, newChord, newDegree, newInterval, noteName, rollWindow,
} from "./theory.mjs";
import { byId, button, element } from "./dom.mjs";
import { initReference } from "./reference.mjs";

const prefix = "rollnote.v1.";
const answerPrefix = prefix + "answer.";
const memoryAnswers = new Map();
let storage;
try { storage = window.localStorage; } catch { /* Training also works with storage disabled. */ }
function readPreference(key) {
  try { return storage?.getItem(prefix + key); } catch { return null; }
}
function setPreference(key, value) {
  try { storage?.setItem(prefix + key, value); } catch { /* Keep the in-memory preference. */ }
}
function dayKey() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function updateScore() {
  const today = answerPrefix + dayKey() + ".";
  const answers = new Map();
  try {
    for (let i = (storage?.length ?? 0) - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith(today)) answers.set(key, storage.getItem(key));
      else if (key?.startsWith(answerPrefix) && key < today) storage.removeItem(key);
    }
  } catch { /* Fall back to the answers entered in this tab. */ }
  for (const [key, value] of memoryAnswers) {
    if (key.startsWith(today)) answers.set(key, value);
    else memoryAnswers.delete(key);
  }
  const correct = [...answers.values()].filter(value => value === "1").length;
  byId("daily-score").textContent = correct + " / " + answers.size;
}
function recordAnswer(correct) {
  // Separate keys prevent simultaneous answers in two tabs from overwriting one another.
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random().toString(36).slice(2);
  const key = answerPrefix + dayKey() + "." + id;
  const value = correct ? "1" : "0";
  memoryAnswers.set(key, value);
  try { storage?.setItem(key, value); } catch { /* The current tab still records the score. */ }
  updateScore();
}

function preference(key, allowed) {
  const saved = readPreference(key);
  return allowed.includes(saved) ? saved : allowed[0];
}
const settings = {
  mode: preference("mode", ["degree", "chord", "interval"]),
  family: preference("family", ["tonal", "church"]),
  level: preference("level", ["1", "2", "3"]),
  order: preference("order", ["mixed", "root"]),
  register: preference("register", ["wide", "compact"]),
  view: preference("view", ["roll", "hidden"]),
  namesOnly: preference("namesOnly", ["off", "on"]),
  intervalRange: preference("intervalRange", ["compound", "simple"]),
};
const sessions = new Map();
const scopeKey = { degree: "family", chord: "level", interval: "intervalRange" };
const sessionKey = () => settings.mode + "-" + settings[scopeKey[settings.mode]];
function freshSession(previous) {
  let question;
  if (settings.mode === "degree") question = newDegree(previous, settings.family);
  else if (settings.mode === "chord") question = newChord(Number(settings.level), previous);
  else question = newInterval(previous, settings.intervalRange === "simple" ? 12 : 24);
  return { question, selection: {}, graded: false, correct: false, group: "triads", voicings: new Map() };
}

function presentation(state) {
  const q = state.question;
  if (q.kind === "chord") {
    const key = settings.order + "-" + settings.register;
    if (!state.voicings.has(key)) state.voicings.set(key, chordVoicing(q, settings.order, settings.register));
    return state.voicings.get(key);
  }
  const played = q.kind === "interval" ? q.pair : [MIDDLE_C + q.root, MIDDLE_C + degreeVoicing(q).target];
  return { played, listed: played };
}
function current() {
  const key = sessionKey();
  if (!sessions.has(key)) sessions.set(key, freshSession());
  return sessions.get(key);
}

function captionItem(label, className) {
  const item = element("span", "legend-entry");
  item.append(element("i", "swatch " + className), document.createTextNode(label));
  return item;
}
function renderRoll(q, played) {
  const ruler = element("div", "ruler");
  const beats = element("div", "ruler-labels");
  for (let beat = 1; beat <= 4; beat++) beats.append(element("span", "", beat));
  ruler.append(element("span", "ruler-cap", "拍"), beats);
  const content = document.createDocumentFragment();
  content.append(ruler);
  const { bottom, rows } = rollWindow(played);
  const roll = byId("roll");
  roll.style.setProperty("--desktop-lane", Math.max(14, Math.min(24, Math.floor(320 / rows))) + "px");
  roll.style.setProperty("--mobile-lane", Math.max(13, Math.min(17, Math.floor(230 / rows))) + "px");
  for (let pitch = bottom + rows - 1; pitch >= bottom; pitch--) {
    const label = noteName(pitch);
    const lane = element("div", label.includes("#") ? "lane sharp" : "lane");
    if (pitch % 12 === 0) lane.classList.add("octave-start");
    const track = element("div", "lane-track");
    if (q.kind === "chord") {
      if (played.includes(pitch)) track.append(element("span", "note-bar chord-note", label));
    } else {
      if (pitch === played[0]) track.append(element("span", "note-bar tonic", label));
      if (pitch === played[1]) track.append(element("span", "note-bar target", label));
    }
    lane.append(element("span", "lane-key", label), track);
    content.append(lane);
  }
  roll.replaceChildren(content);
  if (q.kind === "chord") {
    byId("roll-caption").replaceChildren(captionItem("和弦组成音", ""), element("span", "", "中央 C = C5"));
  } else {
    const labels = q.kind === "degree" ? ["主音", "目标音"] : ["第一个音", "第二个音"];
    byId("roll-caption").replaceChildren(captionItem(labels[0] + " " + noteName(played[0]), "tonic-swatch"), captionItem(labels[1] + " " + noteName(played[1]), ""));
  }
}

const listeningInstructions = {
  degree: "先听主音，再判断第二个音在调式中的级数。",
  chord: "各音同时播放。听出根音与类型，也可以单独听参考音定位。",
  interval: "两个音依次播放。判断它们的实际距离，跨八度的音程按复音程作答。",
};
const listenLabels = { degree: "试听主音和目标音", chord: "试听和弦", interval: "依次试听两个音" };

function renderPresentation(state, voicing) {
  const q = state.question;
  const hidden = settings.view === "hidden";
  const showNames = hidden && settings.namesOnly === "on";
  byId("roll").hidden = hidden;
  byId("roll-caption").hidden = hidden;
  byId("listening-view").hidden = !hidden;
  byId("roll-title-text").textContent = hidden ? (showNames ? "题目音名" : "听题") : "卷帘窗";
  if (!byId("listen").classList.contains("is-playing")) byId("listen").setAttribute("aria-label", listenLabels[q.kind]);
  const revealed = byId("revealed-notes");
  revealed.hidden = !showNames;
  revealed.textContent = "";
  if (!hidden) {
    renderRoll(q, voicing.played);
    return;
  }
  byId("roll").replaceChildren();
  byId("roll-caption").replaceChildren();
  byId("listening-instruction").textContent = listeningInstructions[q.kind];
  byId("reference-tone").hidden = q.kind !== "chord";
  byId("reveal").setAttribute("aria-expanded", String(showNames));
  byId("reveal").textContent = showNames ? "隐藏题目音名" : "显示题目音名";
  if (showNames) {
    const labels = voicing.listed.map(noteName);
    revealed.textContent = q.kind === "degree" ? "主音 " + labels[0] + " · 目标音 " + labels[1]
      : labels.join(q.kind === "chord" ? " · " : " → ");
  }
}

function answerGroup(label, options, field, gridClass) {
  const fieldset = element("fieldset");
  const grid = element("div", "answers " + gridClass);
  for (const option of options) {
    const choice = button("choice");
    choice.dataset.field = field;
    choice.dataset.value = String(option.value);
    choice.append(element("span", "", option.text));
    if (option.sub) choice.append(element("small", "", option.sub));
    choice.setAttribute("aria-label", option.aria ?? [option.text, option.sub].filter(Boolean).join(" "));
    grid.append(choice);
  }
  fieldset.append(element("legend", "", label), grid);
  return fieldset;
}
function updateChoices() {
  const { question, selection, graded } = current();
  for (const choice of byId("answer-options").querySelectorAll("[data-field]")) {
    choice.setAttribute("aria-pressed", String(String(selection[choice.dataset.field]) === choice.dataset.value));
    choice.disabled = graded;
  }
  for (const family of byId("answer-options").querySelectorAll("[data-answer-family]")) family.disabled = graded;
  const ready = question.kind === "chord" ? selection.root !== undefined && selection.quality !== undefined
    : selection[question.kind === "degree" ? "degree" : "distance"] !== undefined;
  byId("submit").disabled = !graded && !ready;
  byId("submit-text").textContent = graded ? "下一题" : "确认答案";
}
function choose(field, value) {
  const state = current();
  if (state.graded) return;
  state.selection[field] = field === "quality" ? value : Number(value);
  updateChoices();
}

function renderFeedback() {
  const { question: q, selection, graded, correct } = current();
  const box = byId("feedback");
  box.replaceChildren();
  box.classList.toggle("wrong", graded && !correct);
  if (!graded) return;
  let title, detail, extra;
  if (q.kind === "degree") {
    title = correct ? "答对了 · 第 " + q.degree + " 级" : "正确答案是第 " + q.degree + " 级";
    detail = element("p", "", NOTES[q.root] + " " + q.mode.en + " 从主音起依次为");
    extra = element("p", "tones");
    q.scale.forEach((pitch, i) => {
      if (i) extra.append(document.createTextNode(" · "));
      extra.append(element("span", i + 1 === q.degree ? "hit" : "", NOTES[pitch]));
    });
  } else if (q.kind === "interval") {
    const names = intervalNames(...q.pair);
    const motion = q.distance === 0 ? "同音" : (q.pair[1] > q.pair[0] ? "上行" : "下行");
    title = (correct ? "答对了 · " : "正确答案是") + names[0];
    detail = element("p", "", q.pair.map(noteName).join(" → ") + "，" + motion + "，相距 " + q.distance + " 个半音。");
    extra = element("p", "", names.length > 1 ? "相同键距也可记作" + names.slice(1).join("或") + "。"
      : q.distance > 12 ? "跨过一个八度后，还相距 " + (q.distance - 12) + " 个半音。" : "");
  } else {
    const match = q.answers.find(a => a.root === selection.root && a.type.id === selection.quality);
    const answer = match ?? q.defaultAnswer;
    title = (correct ? "答对了 · " : "这组音可以组成 ") + chordName(answer);
    detail = element("p", "", chordName(answer) + " 的组成音为 " + answer.notes.map(n => NOTES[n]).join(" · ") + "。");
    const aliases = q.answers.filter(a => a !== answer && chordName(a) !== chordName(answer));
    const bass = presentation(current()).played[0];
    const bassInfo = "本题最低音是 " + noteName(bass) + "。";
    extra = element("p", "", bassInfo + (aliases.length
      ? "这组音也接受 " + aliases.map(chordName).join("、") + "。"
      : "从根音起，各音的半音距离为 " + answer.type.steps.join("、") + "。"));
  }
  box.append(element("strong", "", title), detail);
  if (extra.textContent) box.append(extra);
}

function renderSettings() {
  for (const tab of document.querySelectorAll("[data-mode]")) tab.setAttribute("aria-pressed", String(tab.dataset.mode === settings.mode));
  for (const field of byId("settings").querySelectorAll("[data-for]")) field.hidden = field.dataset.for !== settings.mode;
  for (const control of byId("settings").querySelectorAll("[data-setting]")) {
    control.setAttribute("aria-pressed", String(settings[control.dataset.setting] === control.dataset.value));
  }
}

function renderPrompt(q, voicing) {
  const visible = settings.view === "roll";
  const context = byId("context");
  const heading = byId("question");
  if (q.kind === "degree") {
    const modeName = visible ? NOTES[q.root] + " " + q.mode.en : q.mode.en;
    context.replaceChildren(document.createTextNode("当前调式"), element("strong", "", modeName), element("span", "", q.mode.zh));
    if (visible) heading.replaceChildren(document.createTextNode("音符 "), element("span", "featured", NOTES[q.target]), document.createTextNode(" 是第几级？"));
    else heading.textContent = "第二个音是第几级？";
  } else if (q.kind === "chord") {
    const label = LEVELS[q.level - 1];
    context.replaceChildren(element("span", "", label.name + " · " + label.topic));
    if (visible) context.append(...voicing.listed.map(n => element("span", "context-note", noteName(n))));
    heading.textContent = "这些音组成什么和弦？";
  } else {
    context.replaceChildren(element("span", "", "依次播放"));
    if (visible) context.append(element("strong", "", q.pair.map(noteName).join(" → ")));
    heading.textContent = "两个音相隔什么音程？";
  }
}

function renderOptions(state) {
  const q = state.question;
  const options = byId("answer-options");
  if (q.kind === "degree") {
    const degrees = [1, 2, 3, 4, 5, 6, 7].map(n => ({ value: n, text: n, sub: "级", aria: "第 " + n + " 级" }));
    options.replaceChildren(answerGroup("目标音的级数", degrees, "degree", "degree-options"));
  } else if (q.kind === "interval") {
    options.replaceChildren(answerGroup("按实际键距选择音程", q.options, "distance", "interval-options"));
  } else {
    const roots = NOTES.map((note, i) => ({ value: i, text: note }));
    const qualities = CHORDS.filter(t => t.level <= q.level && chordGroup(t) === state.group).map(t => ({ value: t.id, text: t.label, sub: t.zh }));
    const types = answerGroup("和弦类型", qualities, "quality", "quality-options");
    if (q.level > 1) {
      const groups = element("div", "answer-families");
      for (const family of CHORD_GROUPS.filter(f => f.level <= q.level)) {
        const control = button("", family.name);
        control.dataset.answerFamily = family.id;
        control.setAttribute("aria-pressed", String(state.group === family.id));
        control.disabled = state.graded;
        groups.append(control);
      }
      types.insertBefore(groups, types.lastElementChild);
    }
    options.replaceChildren(answerGroup("根音", roots, "root", "root-options"), types);
  }
  updateChoices();
}

function render() {
  const state = current();
  const voicing = presentation(state);
  renderSettings();
  renderPrompt(state.question, voicing);
  renderPresentation(state, voicing);
  renderOptions(state);
  const help = byId("shortcuts");
  help.replaceChildren();
  if (settings.mode === "degree") help.append(element("kbd", "", "1–7"), document.createTextNode("选择级数"));
  help.append(element("kbd", "", "Enter"), document.createTextNode("确认或下一题"));
  renderFeedback();
  updateScore();
}
function submit() {
  const state = current();
  if (byId("submit").disabled) return;
  if (state.graded) {
    stopAudio();
    sessions.set(sessionKey(), freshSession(state.question));
    render();
    const heading = byId("question");
    heading.focus({ preventScroll: true });
    if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView({ block: "nearest" });
    return;
  }
  state.correct = isCorrect(state.question, state.selection);
  state.graded = true;
  recordAnswer(state.correct);
  updateChoices();
  renderFeedback();
  byId("submit").focus({ preventScroll: true });
}

let audioContext, endTimer, playback = 0;
const oscillators = new Set();
function stopAudio() {
  playback++;
  clearTimeout(endTimer);
  for (const osc of oscillators) {
    try { osc.stop(); } catch { /* A scheduled tone may have just ended. */ }
  }
  oscillators.clear();
  byId("listen").classList.remove("is-playing");
  byId("listen-label").textContent = "试听";
  byId("listen").setAttribute("aria-label", listenLabels[settings.mode]);
  byId("reference-tone").classList.remove("is-playing");
  byId("reference-tone").textContent = "听参考音 C5";
}
function tone(pitch, start, length, volume) {
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = "triangle";
  osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(audioContext.destination);
  oscillators.add(osc);
  osc.onended = () => { oscillators.delete(osc); osc.disconnect(); gain.disconnect(); };
  osc.start(start);
  osc.stop(start + length + 0.01);
}
async function listen(reference = false) {
  const control = byId(reference ? "reference-tone" : "listen");
  if (control.classList.contains("is-playing")) { stopAudio(); return; }
  stopAudio();
  const token = playback;
  byId("sound-status").textContent = "";
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error("Audio unavailable");
    audioContext ??= new Audio();
    control.classList.add("is-playing");
    if (reference) control.textContent = "停止参考音";
    else {
      byId("listen-label").textContent = "停止";
      control.setAttribute("aria-label", "停止试听");
    }
    if (audioContext.state !== "running") await audioContext.resume();
    if (token !== playback) return;
    const state = current();
    const { played } = presentation(state);
    const start = audioContext.currentTime + 0.025;
    let duration;
    if (reference) {
      tone(MIDDLE_C, start, 0.7, 0.18);
      duration = 760;
    } else if (state.question.kind === "chord") {
      for (const pitch of played) tone(pitch, start, 0.95, 0.17 / Math.sqrt(played.length));
      duration = 1020;
    } else {
      tone(played[0], start, 0.42, 0.18);
      tone(played[1], start + 0.5, 0.7, 0.18);
      duration = 1260;
    }
    endTimer = setTimeout(stopAudio, duration);
  } catch {
    if (token !== playback) return;
    stopAudio();
    byId("listen-label").textContent = "试听不可用";
    byId("sound-status").textContent = "浏览器暂时无法播放音频，仍可看图作答。";
  }
}

for (const item of LEVELS) {
  const control = button("", item.name);
  control.dataset.setting = "level";
  control.dataset.value = String(item.number);
  control.setAttribute("aria-label", item.name + " · " + item.topic);
  control.title = item.topic;
  byId("levels").append(control);
}
document.querySelector(".mode-tabs").addEventListener("click", event => {
  const value = event.target.closest("[data-mode]")?.dataset.mode;
  if (!value || value === settings.mode) return;
  stopAudio();
  settings.mode = value;
  setPreference("mode", value);
  render();
});
byId("settings").addEventListener("click", event => {
  const control = event.target.closest("[data-setting]");
  if (!control) return;
  const { setting, value } = control.dataset;
  if (settings[setting] === value) return;
  stopAudio();
  settings[setting] = value;
  setPreference(setting, value);
  render();
});
byId("answer-options").addEventListener("click", event => {
  const family = event.target.closest("[data-answer-family]")?.dataset.answerFamily;
  if (family) {
    const state = current();
    if (state.graded || state.group === family) return;
    state.group = family;
    delete state.selection.quality;
    renderOptions(state);
    byId("answer-options").querySelector('[data-answer-family="' + family + '"]').focus({ preventScroll: true });
    return;
  }
  const choice = event.target.closest("[data-field]");
  if (choice) choose(choice.dataset.field, choice.dataset.value);
});
byId("listen").addEventListener("click", () => listen());
byId("reference-tone").addEventListener("click", () => listen(true));
byId("reveal").addEventListener("click", () => {
  const state = current();
  settings.namesOnly = settings.namesOnly === "on" ? "off" : "on";
  setPreference("namesOnly", settings.namesOnly);
  renderPresentation(state, presentation(state));
});
byId("submit").addEventListener("click", submit);
document.addEventListener("keydown", event => {
  if (byId("practice").hidden || event.target.closest?.("a, input, select, textarea") || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (event.repeat) { if (event.key === "Enter") event.preventDefault(); return; }
  if (settings.mode === "degree" && /^[1-7]$/.test(event.key)) {
    event.preventDefault();
    choose("degree", event.key);
    return;
  }
  if (event.key !== "Enter") return;
  const target = event.target.closest?.("button");
  if (target && target.id !== "submit" && target.getAttribute("aria-pressed") !== "true") return;
  if (target && target.id !== "submit" && !target.dataset.field) return;
  event.preventDefault();
  submit();
});
window.addEventListener("storage", event => { if (!event.key || event.key.startsWith(answerPrefix)) updateScore(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopAudio();
  else updateScore();
});
function showPage(focusHeading = false) {
  stopAudio();
  const knowledge = location.hash === "#knowledge";
  byId("knowledge").hidden = !knowledge;
  byId("practice").hidden = knowledge;
  byId(knowledge ? "knowledge-link" : "practice-link").setAttribute("aria-current", "page");
  byId(knowledge ? "practice-link" : "knowledge-link").removeAttribute("aria-current");
  document.title = (knowledge ? "和弦知识" : "卷帘窗练习室") + " · Rollnote";
  if (!knowledge) render();
  else updateScore();
  if (focusHeading) {
    window.scrollTo(0, 0);
    byId(knowledge ? "knowledge-title" : "question").focus({ preventScroll: true });
  }
}
initReference();
window.addEventListener("hashchange", () => showPage(true));
showPage();
