// The 12 labels are the spellings used by a sharp-only piano roll.
export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const MODES = [
  { id: "ionian", zh: "伊奥尼亚", en: "Ionian", steps: [0, 2, 4, 5, 7, 9, 11] },
  { id: "dorian", zh: "多利亚", en: "Dorian", steps: [0, 2, 3, 5, 7, 9, 10] },
  { id: "phrygian", zh: "弗里几亚", en: "Phrygian", steps: [0, 1, 3, 5, 7, 8, 10] },
  { id: "lydian", zh: "利底亚", en: "Lydian", steps: [0, 2, 4, 6, 7, 9, 11] },
  { id: "mixolydian", zh: "混合利底亚", en: "Mixolydian", steps: [0, 2, 4, 5, 7, 9, 10] },
  { id: "aeolian", zh: "爱奥利亚", en: "Aeolian", steps: [0, 2, 3, 5, 7, 8, 10] },
  { id: "locrian", zh: "洛克里亚", en: "Locrian", steps: [0, 1, 3, 5, 6, 8, 10] },
];

export const SCALE_FAMILIES = {
  tonal: [
    { ...MODES[0], zh: "自然大调", en: "Major" },
    { ...MODES[5], zh: "自然小调", en: "Minor" },
  ],
  church: MODES,
};

// Keep compound intervals in the definition for the post-answer explanation.
export const CHORDS = [
  { id: "maj", level: 1, symbol: "", label: "maj", zh: "大三", steps: [0, 4, 7] },
  { id: "min", level: 1, symbol: "m", label: "m", zh: "小三", steps: [0, 3, 7] },
  { id: "dim", level: 1, symbol: "dim", label: "dim", zh: "减三", steps: [0, 3, 6] },
  { id: "aug", level: 1, symbol: "aug", label: "aug", zh: "增三", steps: [0, 4, 8] },
  { id: "dom7", level: 2, symbol: "7", label: "7", zh: "属七", steps: [0, 4, 7, 10] },
  { id: "maj7", level: 2, symbol: "maj7", label: "maj7", zh: "大七", steps: [0, 4, 7, 11] },
  { id: "min7", level: 2, symbol: "m7", label: "m7", zh: "小七", steps: [0, 3, 7, 10] },
  { id: "half-dim7", level: 2, symbol: "ø7", label: "ø7", zh: "半减七", steps: [0, 3, 6, 10] },
  { id: "dim7", level: 2, symbol: "dim7", label: "dim7", zh: "减七", steps: [0, 3, 6, 9] },
  { id: "min-maj7", level: 2, symbol: "m(maj7)", label: "m(maj7)", zh: "小大七", steps: [0, 3, 7, 11] },
  { id: "dom9", level: 3, symbol: "9", label: "9", zh: "属九", steps: [0, 4, 7, 10, 14] },
  { id: "maj9", level: 3, symbol: "maj9", label: "maj9", zh: "大九", steps: [0, 4, 7, 11, 14] },
  { id: "min9", level: 3, symbol: "m9", label: "m9", zh: "小九", steps: [0, 3, 7, 10, 14] },
  { id: "add9", level: 3, symbol: "add9", label: "add9", zh: "大三加九", steps: [0, 4, 7, 14] },
  { id: "min-add9", level: 3, symbol: "m(add9)", label: "m(add9)", zh: "小三加九", steps: [0, 3, 7, 14] },
  { id: "add11", level: 3, symbol: "add11", label: "add11", zh: "大三加十一", steps: [0, 4, 7, 17] },
  { id: "min-add11", level: 3, symbol: "m(add11)", label: "m(add11)", zh: "小三加十一", steps: [0, 3, 7, 17] },
];

export const LEVELS = [
  { number: 1, name: "初级", topic: "三和弦" },
  { number: 2, name: "中级", topic: "三和弦、七和弦" },
  { number: 3, name: "高级", topic: "三、七、九及加音和弦" },
];

export const CHORD_GROUPS = [
  { id: "triads", name: "三和弦", level: 1 },
  { id: "sevenths", name: "七和弦", level: 2 },
  { id: "ninths", name: "九和弦", level: 3 },
  { id: "added", name: "加音和弦", level: 3 },
];

const DEGREE_NUMBERS = {
  triads: [1, 3, 5],
  sevenths: [1, 3, 5, 7],
  ninths: [1, 3, 5, 7, 9],
  add9: [1, 3, 5, 9],
  add11: [1, 3, 5, 11],
};

export function chordGroup(type) {
  if (type.level === 1) return "triads";
  if (type.level === 2) return "sevenths";
  return type.steps.length === 5 ? "ninths" : "added";
}

export function pitches(root, steps) {
  return steps.map(step => (root + step) % 12);
}

// Use the same ascending pitch for playback and the roll, including across C.
export function degreeVoicing(question) {
  const target = question.root + question.mode.steps[question.degree - 1];
  const bottom = target < 12 ? 0 : Math.floor((question.root + target - 11) / 2);
  return { target, bottom };
}

function pitchMask(notes) {
  return notes.reduce((mask, pitch) => mask | (1 << (pitch % 12)), 0);
}

const banks = LEVELS.map(level => {
  const qualities = CHORDS.filter(type => type.level <= level.number);
  return NOTES.flatMap((_, root) => qualities.map(type => {
    const notes = pitches(root, type.steps);
    return { root, type, notes, mask: pitchMask(notes) };
  }));
});

function pick(list, random = Math.random) {
  return list[Math.floor(random() * list.length)];
}

function shuffled(notes, random = Math.random) {
  const result = [...notes];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.every((note, i) => note === notes[i])) {
    [result[0], result[1]] = [result[1], result[0]];
  }
  return result;
}

export function newDegree(previous, family = "church", random = Math.random) {
  const modes = SCALE_FAMILIES[family];
  const count = 12 * modes.length * 7;
  let index = Math.floor(random() * (previous ? count - 1 : count));
  if (previous && index >= previous.index) index++;
  const degree = index % 7 + 1;
  const mode = modes[Math.floor(index / 7) % modes.length];
  const root = Math.floor(index / (7 * modes.length));
  const scale = pitches(root, mode.steps);
  return { kind: "degree", index, root, mode, degree, scale, target: scale[degree - 1] };
}

export function chordAnswers(level, notes) {
  const mask = pitchMask(notes);
  return banks[level - 1].filter(chord => chord.mask === mask);
}

export function newChord(level, previous, random = Math.random) {
  const bank = banks[level - 1];
  const pool = previous ? bank.filter(chord => chord.mask !== previous.mask) : bank;
  const chord = pick(pool, random);
  return { kind: "chord", level, mask: chord.mask, notes: shuffled(chord.notes, random), answers: chordAnswers(level, chord.notes), defaultAnswer: chord };
}

export function isCorrect(question, selection) {
  if (question.kind === "degree") return selection.degree === question.degree;
  if (question.kind === "interval") return selection.distance === question.distance;
  return question.answers.some(answer => answer.root === selection.root && answer.type.id === selection.quality);
}

export function chordName(chord) {
  return NOTES[chord.root] + chord.type.symbol;
}

// Store absolute MIDI pitches. In this roll middle C is displayed as C5 (MIDI 60).
export const MIDDLE_C = 60;
export const noteName = midi => NOTES[midi % 12] + Math.floor(midi / 12);

export function chordVoicing(question, order, register, random = Math.random) {
  const { root, notes } = question.defaultAnswer;
  const bassClass = order === "root" ? root : pick(notes.filter(note => note !== root), random);
  const floor = register === "wide" ? 43 : 54;
  const bass = floor + (bassClass - floor % 12 + 12) % 12;
  const voiced = notes.map(note => bass + (note - bassClass + 12) % 12).sort((a, b) => a - b);
  if (register === "wide") {
    // Keep the actual bass in place; open the top by one or two octaves.
    for (let i = 1; i < voiced.length - 1; i++) {
      if (random() < 0.5) voiced[i] += 12;
    }
    voiced[voiced.length - 1] += random() < 0.5 ? 12 : 24;
    voiced.sort((a, b) => a - b);
  }
  const listed = order === "root" ? [...voiced] : question.notes.map(pc => voiced.find(midi => midi % 12 === pc));
  if (order === "mixed" && listed.every((midi, i) => midi === voiced[i])) {
    [listed[0], listed[1]] = [listed[1], listed[0]];
  }
  return { played: voiced, listed };
}

export function rollWindow(played) {
  const low = Math.min(...played);
  const high = Math.max(...played);
  const rows = high - low < 12 ? 12 : high - low + 3;
  return { bottom: Math.floor((low + high - rows + 1) / 2), rows };
}

const majorSteps = [0, 2, 4, 5, 7, 9, 11];
const numerals = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三", "十四", "十五"];
const letterIndices = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const simpleNumbers = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7];
const romanNumerals = ["I", "II", "III", "IV", "V", "VI", "VII"];

function accidental(alteration) {
  return (alteration < 0 ? "♭" : "♯").repeat(Math.abs(alteration));
}

export const REFERENCE_ROOTS = simpleNumbers.map((degree, pitch) => {
  const prefix = accidental(pitch - majorSteps[degree - 1]);
  return { degree, pitch, roman: prefix + romanNumerals[degree - 1], label: prefix + degree };
});

function namedInterval(number, distance) {
  const degree = (number - 1) % 7;
  const standard = majorSteps[degree] + Math.floor((number - 1) / 7) * 12;
  const difference = distance - standard;
  const perfect = [0, 3, 4].includes(degree);
  let quality;
  if (difference > 0) quality = difference === 1 ? "增" : "倍增";
  else if (difference === 0) quality = perfect ? "纯" : "大";
  else if (!perfect && difference === -1) quality = "小";
  else quality = difference === (perfect ? -1 : -2) ? "减" : "倍减";
  return quality + numerals[number] + "度";
}

export function chordIntervals(type) {
  const group = chordGroup(type);
  const shape = group === "added" ? (type.steps.at(-1) === 14 ? "add9" : "add11") : group;
  const numbers = DEGREE_NUMBERS[shape];
  return type.steps.map((semitones, i) => ({
    number: numbers[i],
    semitones,
    name: namedInterval(numbers[i], semitones),
  }));
}

// A lower-case numeral already expresses a minor third. Only the suffix differs.
const romanSuffixes = {
  min: "", dim: "°", aug: "+", min7: "7", dim7: "°7", "min-maj7": "(maj7)",
  min9: "9", "min-add9": "add9", "min-add11": "add11",
};

export function referenceChord(type, root = REFERENCE_ROOTS[0]) {
  const numeral = type.steps[1] === 3 ? root.roman.toLowerCase() : root.roman;
  const tones = chordIntervals(type).map(interval => {
    // Retain the diatonic spelling before folding both the degree and pitch into one octave.
    const position = root.degree - 1 + interval.number - 1;
    const naturalPitch = majorSteps[position % 7] + 12 * Math.floor(position / 7);
    const pitch = root.pitch + interval.semitones;
    const label = accidental(pitch - naturalPitch) + (position % 7 + 1);
    return { label, pitch: pitch % 12, interval: interval.name };
  });
  return { symbol: numeral + (romanSuffixes[type.id] ?? type.symbol), tones };
}

const letterPosition = midi => 7 * Math.floor(midi / 12) + letterIndices[NOTES[midi % 12][0]];

export function intervalNames(first, second) {
  const distance = Math.abs(second - first);
  const base = distance % 12;
  const number = simpleNumbers[base] + 7 * Math.floor(distance / 12);
  const names = [namedInterval(number, distance)];
  if (base === 6) names.push(namedInterval(number + 1, distance));
  const written = namedInterval(Math.abs(letterPosition(second) - letterPosition(first)) + 1, distance);
  if (!names.includes(written)) names.push(written);
  return names;
}

export function newInterval(previous, maxDistance = 24, random = Math.random) {
  const distances = Array.from({ length: maxDistance + 1 }, (_, i) => i);
  const distance = pick(distances.filter(n => n !== previous?.distance), random);
  const low = 45 + Math.floor(random() * 23);
  const ascending = random() < 0.5;
  const pair = ascending ? [low, low + distance] : [low + distance, low];
  const near = shuffled(distances.filter(n => n !== distance && Math.abs(n - distance) <= 4), random);
  const choices = [distance, ...near.slice(0, 2)];
  choices.push(pick(distances.filter(n => !choices.includes(n)), random));
  // Build labels against the same first note for correct answers and distractors.
  const options = shuffled(choices, random).map(value => ({
    value, text: intervalNames(pair[0], pair[0] + (ascending ? value : -value)).join(" / "),
  }));
  return { kind: "interval", pair, distance, options };
}
