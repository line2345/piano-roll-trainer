import test from "node:test";
import assert from "node:assert/strict";
import {
  CHORDS, CHORD_GROUPS, MODES, NOTES, REFERENCE_ROOTS, SCALE_FAMILIES, chordAnswers, chordGroup, chordIntervals,
  chordName, chordVoicing, degreeVoicing, intervalNames, isCorrect, newChord, newDegree, newInterval,
  noteName, pitches, referenceChord, rollWindow,
} from "../theory.mjs";

test("all 84 transposed modes have seven distinct piano-roll keys, starting at the tonic", () => {
  assert.equal(NOTES.length, 12);
  for (const name of NOTES) assert.match(name, /^[A-G]#?$/);
  for (let root = 0; root < 12; root++) {
    for (const mode of MODES) {
      const scale = pitches(root, mode.steps);
      assert.equal(scale[0], root);
      assert.equal(new Set(scale).size, 7);
      assert.ok(scale.every(n => n >= 0 && n < 12));
    }
  }
  const dorian = MODES.find(mode => mode.id === "dorian");
  assert.deepEqual(pitches(6, dorian.steps).map(n => NOTES[n]), ["F#", "G#", "A", "B", "C#", "D#", "E"]);
});

test("degree questions grade the actual degree from 1 to 7", () => {
  let previous;
  for (let i = 0; i < 1200; i++) {
    const q = newDegree(previous);
    assert.notEqual(q.index, previous?.index);
    for (let d = 1; d <= 7; d++) {
      assert.equal(isCorrect(q, { degree: d }), q.target === q.scale[d - 1]);
    }
    previous = q;
  }
});

test("all 588 degree voicings fit both audible pitches in the twelve displayed rows", () => {
  for (let root = 0; root < 12; root++) {
    for (const mode of MODES) {
      for (let degree = 1; degree <= 7; degree++) {
        const { target, bottom } = degreeVoicing({ root, mode, degree });
        assert.equal(target - root, mode.steps[degree - 1]);
        assert.ok(bottom <= root && target <= bottom + 11);
      }
    }
  }
});

test("every root and chord quality grades by exact unordered pitch classes", () => {
  for (const type of CHORDS) {
    for (let root = 0; root < 12; root++) {
      const notes = pitches(root, type.steps).reverse();
      const answers = chordAnswers(type.level, notes);
      const q = { kind: "chord", answers };
      assert.ok(isCorrect(q, { root, quality: type.id }));
      const expected = [...notes].sort((a, b) => a - b);
      for (const candidate of CHORDS.filter(c => c.level === type.level)) {
        for (let r = 0; r < 12; r++) {
          const actual = pitches(r, candidate.steps).sort((a, b) => a - b);
          assert.equal(isCorrect(q, { root: r, quality: candidate.id }), actual.join() === expected.join());
        }
      }
    }
  }
});

test("ambiguous roots are accepted and an added ninth is distinct from a ninth chord", () => {
  assert.deepEqual(chordAnswers(1, [8, 0, 4]).map(chordName), ["Caug", "Eaug", "G#aug"]);
  assert.deepEqual(chordAnswers(2, [9, 0, 6, 3]).map(chordName), ["Cdim7", "D#dim7", "F#dim7", "Adim7"]);
  assert.ok(chordAnswers(3, [2, 7, 0, 4]).some(a => chordName(a) === "Cadd9"));
  assert.ok(!chordAnswers(3, [2, 7, 0, 4]).some(a => chordName(a) === "Cmaj9"));
  assert.ok(chordAnswers(3, [2, 7, 0, 4, 11]).some(a => chordName(a) === "Cmaj9"));
});

test("all three levels show a shuffled, complete chord and avoid immediate repeats", () => {
  for (const level of [1, 2, 3]) {
    let previous;
    for (let i = 0; i < 200; i++) {
      const q = newChord(level, previous);
      assert.notEqual(q.mask, previous?.mask);
      assert.ok(q.defaultAnswer.type.level <= level);
      assert.equal(new Set(q.notes).size, q.notes.length);
      assert.notDeepEqual(q.notes, q.defaultAnswer.notes);
      assert.ok(q.answers.length > 0);
      assert.equal(q.notes.length, q.defaultAnswer.type.steps.length);
      previous = q;
    }
  }
});

test("the two scale families cover all intended roots and degrees under their own names", () => {
  assert.deepEqual(SCALE_FAMILIES.tonal.map(m => m.en), ["Major", "Minor"]);
  assert.equal(SCALE_FAMILIES.church.length, 7);
  for (const [family, modes] of Object.entries(SCALE_FAMILIES)) {
    const count = modes.length * 12 * 7;
    const seen = new Set();
    for (let i = 0; i < count; i++) {
      const q = newDegree(null, family, () => (i + 0.5) / count);
      assert.ok(modes.includes(q.mode));
      assert.equal(q.scale[q.degree - 1], q.target);
      seen.add([q.root, q.mode.id, q.degree].join("/"));
    }
    assert.equal(seen.size, count);
  }
});

test("intermediate and advanced banks can actually draw and accept every lower-level quality", () => {
  for (const level of [1, 2, 3]) {
    const qualities = CHORDS.filter(t => t.level <= level);
    const count = qualities.length * 12;
    const seen = new Set();
    for (let i = 0; i < count; i++) {
      const q = newChord(level, null, () => (i + 0.5) / count);
      const { type, root } = q.defaultAnswer;
      seen.add([root, type.id].join("/"));
      assert.ok(qualities.includes(type));
      assert.ok(q.answers.every(a => a.type.level <= level));
      assert.ok(isCorrect(q, { root, quality: type.id }));
    }
    assert.equal(seen.size, count);
  }
});

test("every arrangement and register preserves each chord and its accepted roots across octaves", () => {
  const qualities = CHORDS.filter(t => t.level <= 3);
  const count = 12 * qualities.length;
  for (let i = 0; i < count; i++) {
    const q = newChord(3, null, () => (i + 0.5) / count);
    for (const order of ["root", "mixed"]) {
      for (const register of ["compact", "wide"]) {
        for (const seed of [0.01, 0.55, 0.98]) {
          const { played, listed } = chordVoicing(q, order, register, () => seed);
          assert.deepEqual([...listed].sort((a, b) => a - b), played);
          assert.deepEqual(chordAnswers(3, played).map(chordName), q.answers.map(chordName));
          assert.equal(q.defaultAnswer.root === played[0] % 12, order === "root");
          if (order === "mixed") assert.notDeepEqual(listed, played);
          else assert.deepEqual(listed, played);
          const span = played.at(-1) - played[0];
          assert.equal(span > 12, register === "wide");
          const { bottom, rows } = rollWindow(played);
          assert.equal(rows === 12, register === "compact");
          assert.ok(played.every(midi => midi >= bottom && midi < bottom + rows && /^[A-G]#?[0-9]+$/.test(noteName(midi))));
        }
      }
    }
  }
});

test("intervals retain direction-independent compound distance and valid sharp-key enharmonics", () => {
  assert.deepEqual(intervalNames(60, 60), ["纯一度"]);
  assert.deepEqual(intervalNames(63, 60), ["小三度", "增二度"]);
  assert.deepEqual(intervalNames(60, 66), ["增四度", "减五度"]);
  assert.deepEqual(intervalNames(60, 74), ["大九度"]);
  assert.deepEqual(intervalNames(78, 60), ["增十一度", "减十二度"]);
  assert.deepEqual(intervalNames(84, 60), ["纯十五度"]);
  for (const limit of [12, 24]) {
    const seen = new Set();
    for (let d = 0; d <= limit; d++) {
      const q = newInterval(null, limit, () => (d + 0.5) / (limit + 1));
      const [a, b] = q.pair;
      assert.equal(Math.abs(a - b), d);
      assert.deepEqual(intervalNames(a, b), intervalNames(b, a));
      assert.equal(new Set(q.options.map(o => o.value)).size, 4);
      assert.equal(new Set(q.options.map(o => o.text)).size, 4);
      assert.equal(q.options.filter(o => isCorrect(q, { distance: o.value })).length, 1);
      assert.ok(q.options.every(o => o.value >= 0 && o.value <= limit && !o.text.includes("undefined")));
      assert.ok(q.options.find(o => o.value === d).text.includes(intervalNames(a, b)[0]));
      seen.add(q.distance);
    }
    assert.equal(seen.size, limit + 1);
  }
});

test("all knowledge rows use functional interval names for extensions, diminished and augmented chords", () => {
  for (const type of CHORDS) {
    const parts = chordIntervals(type);
    assert.deepEqual(parts.map(p => p.semitones), type.steps);
    assert.equal(parts[0].name, "纯一度");
    assert.ok(parts.every(p => typeof p.name === "string" && !p.name.includes("undefined")));
    assert.ok(CHORD_GROUPS.some(g => g.id === chordGroup(type) && g.level === type.level));
  }
  const parts = id => chordIntervals(CHORDS.find(t => t.id === id));
  assert.deepEqual(parts("dim7").map(x => x.name), ["纯一度", "小三度", "减五度", "减七度"]);
  assert.equal(parts("aug")[2].name, "增五度");
  assert.deepEqual(parts("maj9").map(x => x.name), ["纯一度", "大三度", "纯五度", "大七度", "大九度"]);
  assert.equal(parts("add9").at(-1).number, 9);
  assert.equal(parts("min-add11").at(-1).name, "纯十一度");
  assert.equal(noteName(60), "C5");
});

test("reference symbols and folded degrees distinguish qualities and extended chords", () => {
  const expected = [
    ["I", "1 3 5"], ["i", "1 ♭3 5"], ["i°", "1 ♭3 ♭5"], ["I+", "1 3 ♯5"],
    ["I7", "1 3 5 ♭7"], ["Imaj7", "1 3 5 7"], ["i7", "1 ♭3 5 ♭7"],
    ["iø7", "1 ♭3 ♭5 ♭7"], ["i°7", "1 ♭3 ♭5 ♭♭7"], ["i(maj7)", "1 ♭3 5 7"],
    ["I9", "1 3 5 ♭7 2"], ["Imaj9", "1 3 5 7 2"], ["i9", "1 ♭3 5 ♭7 2"],
    ["Iadd9", "1 3 5 2"], ["iadd9", "1 ♭3 5 2"], ["Iadd11", "1 3 5 4"], ["iadd11", "1 ♭3 5 4"],
  ];
  assert.deepEqual(CHORDS.map(type => {
    const { symbol, tones } = referenceChord(type);
    return [symbol, tones.map(t => t.label).join(" ")];
  }), expected);
});

test("all 204 transpositions have one correctly spelled, unique highlighted position per tone", () => {
  const major = [0, 2, 4, 5, 7, 9, 11];
  assert.equal(REFERENCE_ROOTS.length, 12);
  for (const root of REFERENCE_ROOTS) {
    for (const type of CHORDS) {
      const { tones } = referenceChord(type, root);
      assert.equal(tones[0].label, root.label);
      assert.deepEqual(tones.map(t => t.pitch), pitches(root.pitch, type.steps));
      assert.equal(new Set(tones.map(t => t.pitch)).size, tones.length);
      for (const { pitch, label } of tones) {
        assert.match(label, /^(♯*|♭*)[1-7]$/u);
        const alteration = [...label.slice(0, -1)].reduce((a, sign) => a + (sign === "♯" ? 1 : -1), 0);
        assert.equal((12 + major[Number(label.at(-1)) - 1] + alteration) % 12, pitch);
      }
    }
  }
  for (const [id, root, name, labels] of [
    ["dom7", 7, "V7", ["5", "7", "2", "4"]],
    ["min7", 2, "ii7", ["2", "4", "6", "1"]],
    ["maj", 3, "♭III", ["♭3", "5", "♭7"]],
    ["dim7", 6, "♯iv°7", ["♯4", "6", "1", "♭3"]],
  ]) {
    const { symbol, tones } = referenceChord(CHORDS.find(t => t.id === id), REFERENCE_ROOTS[root]);
    assert.equal(symbol, name);
    assert.deepEqual(tones.map(t => t.label), labels);
  }
});
