/**
 * A compact way to write short melodies (famous themes) in code, turned into MusicXML.
 *
 * Bars are separated by "|". Each note is `<step><accidental?><octave><duration><dot?><tie?>`:
 *   "F#5q"  F♯5 quarter      "Bb4h."  B♭4 dotted half      "E5e~"  E5 eighth tied to the next
 *   "rq"    quarter rest     durations: w h q e s
 * Accidentals are the sounding pitch; whether one is printed follows the key signature and the
 * accidentals already used in the bar, as on paper. A first bar shorter than the time signature
 * is a pickup (anacrusis).
 *
 * Slurs are parentheses around the notes they cover, and may cross barlines:
 *   "(D4e F#4e)"   "(A4q B4q | C#5q D5q)"
 * Bowings, articulations and fingerings follow a "!" after the dot / tie, in any order:
 *   "A4q!d" down-bow   "!u" up-bow   "!s" staccato   "!t" tenuto   "!a" accent   "!f" fermata
 *   "!0".."!5" finger (0 is the open string, 5 only exists on the piano)   combined: "A4q!ds", "(E5q.~!u2"
 */

export interface Melody {
  /** Key signature: sharps (positive) or flats (negative). */
  fifths: number;
  mode: "major" | "minor";
  time: [beats: number, beatType: number];
  /** Quarter notes per minute. */
  tempo: number;
  bars: string;
}

export const DIVISIONS = 4; // per quarter: a sixteenth is 1
const LENGTH: Record<string, number> = { w: 16, h: 8, q: 4, e: 2, s: 1 };
export const TYPE: Record<string, string> = { w: "whole", h: "half", q: "quarter", e: "eighth", s: "16th" };
const ALTER: Record<string, number> = { "": 0, "#": 1, "##": 2, b: -1, bb: -2 };
export const ACCIDENTAL: Record<number, string> = { [-2]: "flat-flat", [-1]: "flat", 0: "natural", 1: "sharp", 2: "double-sharp" };

const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];

/** Alteration each letter gets from a key signature. */
export function keyAlterations(fifths: number): Record<string, number> {
  const out: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) SHARP_ORDER.slice(0, fifths).forEach((s) => (out[s] = 1));
  if (fifths < 0) FLAT_ORDER.slice(0, -fifths).forEach((s) => (out[s] = -1));
  return out;
}

/** Letters altered by a key signature, in the order they are written. */
export function keySignatureLetters(fifths: number): string[] {
  return fifths > 0 ? SHARP_ORDER.slice(0, fifths) : fifths < 0 ? FLAT_ORDER.slice(0, -fifths) : [];
}

export interface Token {
  rest: boolean;
  step: string;
  alter: number;
  octave: number;
  dur: string;
  length: number;
  dotted: boolean;
  tie: boolean;
  /** Letters and digits written after "!": d u s t a f and a finger 0–5. */
  marks: string;
  /** A slur starts / ends on this note. */
  slurStart: boolean;
  slurStop: boolean;
}

const NOTE_RE = /^([A-G])(##|#|bb|b)?(\d)([whqes])(\.)?(~)?((?:![dustaf0-5]+)*)$/;
const REST_RE = /^r([whqes])(\.)?$/;
const SLUR_RE = /^(\(?)(.*?)(\)?)$/;

export function parseToken(raw: string): Token {
  const rest = REST_RE.exec(raw);
  if (rest) {
    const dotted = !!rest[2];
    return {
      rest: true,
      step: "",
      alter: 0,
      octave: 0,
      dur: rest[1],
      dotted,
      tie: false,
      length: LENGTH[rest[1]] * (dotted ? 1.5 : 1),
      marks: "",
      slurStart: false,
      slurStop: false,
    };
  }
  const [, open, core, close] = SLUR_RE.exec(raw)!;
  const m = NOTE_RE.exec(core);
  if (!m) throw new Error(`Bad melody token: ${raw}`);
  const dotted = !!m[5];
  return {
    rest: false,
    step: m[1],
    alter: ALTER[m[2] ?? ""],
    octave: Number(m[3]),
    dur: m[4],
    dotted,
    tie: !!m[6],
    length: LENGTH[m[4]] * (dotted ? 1.5 : 1),
    marks: m[7].replace(/!/g, ""),
    slurStart: !!open,
    slurStop: !!close,
  };
}

/** Slurs must pair up, cover at least two notes and never nest. */
export function checkSlurs(tokens: Token[]) {
  let open = false;
  for (const t of tokens) {
    if (t.slurStart && (open || t.slurStop)) throw new Error("A slur cannot start inside another or cover a single note");
    if (t.slurStop && !open) throw new Error("Slur closed but never opened");
    open = (open || t.slurStart) && !t.slurStop;
  }
  if (open) throw new Error("Slur opened but never closed");
}

function parseBars(melody: Melody): Token[][] {
  const bars = melody.bars
    .split("|")
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => b.split(/\s+/).map(parseToken));
  checkSlurs(bars.flat());
  return bars;
}

const ARTICULATIONS: [mark: string, element: string][] = [
  ["a", "accent"],
  ["s", "staccato"],
  ["t", "tenuto"],
];

const fingerOf = (marks: string) => /[0-5]/.exec(marks)?.[0];

/**
 * What goes inside <notations> for a note's slur and "!" marks. A second staff (the piano's left
 * hand) numbers its slurs apart and puts its fingerings below.
 */
export function markNotations(t: Token, slurNumber = 1, fingeringBelow = false): string {
  const slur = t.slurStop
    ? `<slur type="stop" number="${slurNumber}"/>`
    : t.slurStart
      ? `<slur type="start" number="${slurNumber}"/>`
      : "";
  const finger = fingerOf(t.marks);
  const technical =
    (t.marks.includes("d") ? "<down-bow/>" : "") +
    (t.marks.includes("u") ? "<up-bow/>" : "") +
    (finger ? `<fingering${fingeringBelow ? ' placement="below"' : ""}>${finger}</fingering>` : "");
  const articulations = ARTICULATIONS.map(([mark, element]) => (t.marks.includes(mark) ? `<${element}/>` : "")).join("");
  return (
    slur +
    (technical ? `<technical>${technical}</technical>` : "") +
    (articulations ? `<articulations>${articulations}</articulations>` : "") +
    (t.marks.includes("f") ? `<fermata type="upright"/>` : "")
  );
}

const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A melody note as it is played, for anything that needs more than the engraving. */
export interface MelodyNote {
  /** Position among all the notes and rests, in written order. */
  index: number;
  bar: number;
  rest: boolean;
  midi: number;
  /** Onset and length in sixteenths. */
  start: number;
  length: number;
  /** Tied to the next note / continues the previous one (held, not played again). */
  tie: boolean;
  tied: boolean;
  /** Under a slur, and whether it is the first note of it. */
  slurred: boolean;
  slurStart: boolean;
  down: boolean;
  up: boolean;
  staccato: boolean;
  tenuto: boolean;
  accent: boolean;
  fermata: boolean;
  finger: number | null;
}

export function melodyNotes(melody: Melody): MelodyNote[] {
  const out: MelodyNote[] = [];
  let start = 0;
  let inSlur = false;
  let tiedFrom: Token | null = null;
  parseBars(melody).forEach((tokens, bar) => {
    for (const t of tokens) {
      const finger = fingerOf(t.marks);
      out.push({
        index: out.length,
        bar,
        rest: t.rest,
        midi: t.rest ? 0 : 12 * (t.octave + 1) + PITCH_CLASS[t.step] + t.alter,
        start,
        length: t.length,
        tie: t.tie,
        tied: !t.rest && !!tiedFrom && tiedFrom.step === t.step && tiedFrom.octave === t.octave,
        slurred: inSlur || t.slurStart,
        slurStart: t.slurStart,
        down: t.marks.includes("d"),
        up: t.marks.includes("u"),
        staccato: t.marks.includes("s"),
        tenuto: t.marks.includes("t"),
        accent: t.marks.includes("a"),
        fermata: t.marks.includes("f"),
        finger: finger ? Number(finger) : null,
      });
      inSlur = (inSlur || t.slurStart) && !t.slurStop;
      tiedFrom = t.tie ? t : null;
      start += t.length;
    }
  });
  return out;
}

/** Extras for short teaching examples; a plain melody needs none. */
export interface MelodyXmlOptions {
  /** Give every note and rest the id `${idPrefix}${index}`, so the engraved figure can be found in the SVG. */
  idPrefix?: string;
  /** Keep the tempo for playback but do not print the metronome mark. */
  hideTempo?: boolean;
  /** MusicXML placed just before the note or rest with that index: dynamics, words, hairpins. */
  before?: Record<number, string>;
  /** MusicXML at the start / end of a bar (index from 0): repeat barlines, endings. On the last bar, `barEnd` replaces the final barline. */
  barStart?: Record<number, string>;
  barEnd?: Record<number, string>;
}

/** Beam state per note (index → level → value) for eighths and sixteenths within each beat. */
export function beams(tokens: Token[], beatLength: number): Map<number, string[]> {
  const out = new Map<number, string[]>();
  const groups: number[][] = [];
  let pos = 0;
  let group: number[] = [];
  let groupBeat = -1;
  tokens.forEach((t, i) => {
    const beat = Math.floor(pos / beatLength);
    const beamable = !t.rest && LENGTH[t.dur] < LENGTH.q;
    if (!beamable || beat !== groupBeat) {
      if (group.length) groups.push(group);
      group = [];
    }
    if (beamable) {
      group.push(i);
      groupBeat = beat;
    }
    pos += t.length;
  });
  if (group.length) groups.push(group);

  for (const g of groups) {
    if (g.length < 2) continue;
    g.forEach((idx, k) => {
      const level1 = k === 0 ? "begin" : k === g.length - 1 ? "end" : "continue";
      const values = [level1];
      if (tokens[idx].dur === "s") {
        const prev = k > 0 && tokens[g[k - 1]].dur === "s";
        const next = k < g.length - 1 && tokens[g[k + 1]].dur === "s";
        values.push(
          prev && next ? "continue" : next ? "begin" : prev ? "end" : k === 0 ? "forward hook" : "backward hook"
        );
      }
      out.set(idx, values);
    });
  }
  return out;
}

export function melodyToMusicXml(melody: Melody, options: MelodyXmlOptions = {}): string {
  const [beats, beatType] = melody.time;
  const barLength = (beats * 16) / beatType;
  // Eighths beam in threes in x/8 (a dotted quarter), otherwise within each beat.
  const beatLength = beatType === 8 ? 6 : 16 / beatType;
  const keyAlter = keyAlterations(melody.fifths);

  const bars = parseBars(melody);

  const pickup = bars.length > 1 && bars[0].reduce((s, t) => s + t.length, 0) < barLength;
  let tiedFrom: Token | null = null;
  let index = 0;

  const measures = bars.map((tokens, barIndex) => {
    const number = pickup ? barIndex : barIndex + 1;
    const inBar = new Map<string, number>();
    const beamMap = beams(tokens, beatLength);
    const parts: string[] = [];

    if (barIndex === 0) {
      parts.push(`<attributes>
        <divisions>${DIVISIONS}</divisions>
        <key><fifths>${melody.fifths}</fifths><mode>${melody.mode}</mode></key>
        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      ${
        options.hideTempo
          ? `<sound tempo="${melody.tempo}"/>`
          : `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${melody.tempo}</per-minute></metronome></direction-type><sound tempo="${melody.tempo}"/></direction>`
      }`);
    }
    if (options.barStart?.[barIndex]) parts.push(options.barStart[barIndex]);

    tokens.forEach((t, i) => {
      const at = index++;
      if (options.before?.[at]) parts.push(options.before[at]);
      const id = options.idPrefix != null ? ` id="${options.idPrefix}${at}"` : "";
      const type = `<type>${TYPE[t.dur]}</type>${t.dotted ? "<dot/>" : ""}`;
      if (t.rest) {
        parts.push(`<note${id}><rest/><duration>${t.length}</duration>${type}</note>`);
        tiedFrom = null;
        return;
      }

      const continuesTie = !!tiedFrom && tiedFrom.step === t.step && tiedFrom.octave === t.octave;
      const key = `${t.step}${t.octave}`;
      const expected = inBar.get(key) ?? keyAlter[t.step];
      const showAccidental = t.alter !== expected && !continuesTie;
      inBar.set(key, t.alter);

      const ties = [continuesTie ? "stop" : null, t.tie ? "start" : null].filter(Boolean) as string[];
      const beam = (beamMap.get(i) ?? []).map((v, level) => `<beam number="${level + 1}">${v}</beam>`).join("");
      const inside = ties.map((x) => `<tied type="${x}"/>`).join("") + markNotations(t);
      const notations = inside ? `<notations>${inside}</notations>` : "";

      parts.push(
        `<note${id}><pitch><step>${t.step}</step>${t.alter ? `<alter>${t.alter}</alter>` : ""}<octave>${t.octave}</octave></pitch>` +
          `<duration>${t.length}</duration>${ties.map((x) => `<tie type="${x}"/>`).join("")}${type}` +
          `${showAccidental ? `<accidental>${ACCIDENTAL[t.alter]}</accidental>` : ""}${beam}${notations}</note>`
      );
      tiedFrom = t.tie ? t : null;
    });

    if (options.barEnd?.[barIndex]) parts.push(options.barEnd[barIndex]);
    else if (barIndex === bars.length - 1) parts.push(`<barline location="right"><bar-style>light-heavy</bar-style></barline>`);
    const implicit = pickup && barIndex === 0 ? ' implicit="yes"' : "";
    return `<measure number="${number}"${implicit}>${parts.join("")}</measure>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Violin</part-name></score-part></part-list>
  <part id="P1">${measures.join("")}</part>
</score-partwise>`;
}
