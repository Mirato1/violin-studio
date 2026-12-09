/**
 * First position seen as a hand shape: which semitone each finger takes on each string in a key,
 * and where two fingers touch (a half step). Strings are indexed G, D, A, E.
 */
import { keyAlterations } from "@/lib/score/melody";

export const OPEN_STRINGS = [55, 62, 69, 76] as const;
export const STRING_LETTERS = ["G", "D", "A", "E"] as const;
/** Highest semitone above the open string reached without leaving first position. */
export const MAX_SEMITONE = 7;
/** Finger that takes each semitone above the open string (two semitones share fingers 1, 2 and 3). */
export const FINGER_AT = [0, 1, 1, 2, 2, 3, 3, 4] as const;

export interface HandKey {
  id: string;
  /** Pitch class of the tonic. */
  tonic: number;
  /** Key signature: sharps (positive) or flats (negative). */
  fifths: number;
}

/** The major keys a violinist meets first, in the order they are usually learnt. */
export const HAND_KEYS: HandKey[] = [
  { id: "g-major", tonic: 7, fifths: 1 },
  { id: "d-major", tonic: 2, fifths: 2 },
  { id: "a-major", tonic: 9, fifths: 3 },
  { id: "c-major", tonic: 0, fifths: 0 },
  { id: "f-major", tonic: 5, fifths: -1 },
  { id: "bb-major", tonic: 10, fifths: -2 },
];

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

const inKey = (key: HandKey, midi: number) => MAJOR.includes((((midi - key.tonic) % 12) + 12) % 12);

export interface StringShape {
  /** Semitone above the open string for fingers 0–4. */
  fingers: [number, number, number, number, number];
  /** Pairs of neighbouring fingers a half step apart, e.g. [2, 3]. [0, 1] is a low first finger. */
  close: [number, number][];
}

export function stringShape(key: HandKey, string: number): StringShape {
  const has = (semitone: number) => inKey(key, OPEN_STRINGS[string] + semitone);
  const fingers: StringShape["fingers"] = [0, has(1) ? 1 : 2, has(3) ? 3 : 4, has(5) ? 5 : 6, has(7) ? 7 : 6];
  const close: [number, number][] = [];
  for (let f = 0; f < 4; f++) if (fingers[f + 1] - fingers[f] === 1) close.push([f, f + 1]);
  return { fingers, close };
}

export interface BoardSpot {
  string: number;
  semitone: number;
}

/** Every place a pitch can be played in first position (an open string and the 4th finger below it, say). */
export function spotsFor(midi: number): BoardSpot[] {
  const out: BoardSpot[] = [];
  OPEN_STRINGS.forEach((open, string) => {
    const semitone = midi - open;
    if (semitone >= 0 && semitone <= MAX_SEMITONE) out.push({ string, semitone });
  });
  return out;
}

/** One octave of the key's scale from its lowest tonic, preferring open strings. */
export function scalePath(key: HandKey): BoardSpot[] {
  let tonic = OPEN_STRINGS[0];
  while ((tonic - key.tonic) % 12 !== 0) tonic++;
  return [...MAJOR, 12].map((step) => {
    const midi = tonic + step;
    let string = 0;
    OPEN_STRINGS.forEach((open, i) => {
      if (open <= midi) string = i;
    });
    return { string, semitone: midi - OPEN_STRINGS[string] };
  });
}

/** Notes of the key within first position, G3 to B5. */
export function keyNotes(key: HandKey): number[] {
  const out: number[] = [];
  for (let midi = OPEN_STRINGS[0]; midi <= OPEN_STRINGS[3] + MAX_SEMITONE; midi++) if (inKey(key, midi)) out.push(midi);
  return out;
}

/** Spell a pitch that belongs to the key the way its key signature writes it. */
export function spellInKey(key: HandKey, midi: number): { step: string; alter: number; octave: number } {
  const alterations = keyAlterations(key.fifths);
  const pc = ((midi % 12) + 12) % 12;
  for (let i = 0; i < 7; i++) {
    const alter = alterations[LETTERS[i]];
    if ((((LETTER_PC[i] + alter) % 12) + 12) % 12 === pc) {
      return { step: LETTERS[i], alter, octave: Math.round((midi - LETTER_PC[i] - alter) / 12) - 1 };
    }
  }
  return { step: "C", alter: 0, octave: Math.floor(midi / 12) - 1 };
}

/** "F#", "Bb": the letter name with its accidental, for labels. */
export function nameInKey(key: HandKey, midi: number): string {
  const s = spellInKey(key, midi);
  return s.step + (s.alter > 0 ? "#" : s.alter < 0 ? "b" : "");
}

/** A single whole note under the key's signature, with no time signature or barline. */
export function noteInKeyXml(key: HandKey, midi: number): string {
  const s = spellInKey(key, midi);
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Violin</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>${key.fifths}</fifths></key>
        <time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>${s.step}</step>${s.alter ? `<alter>${s.alter}</alter>` : ""}<octave>${s.octave}</octave></pitch><duration>4</duration><type>whole</type></note>
      <barline location="right"><bar-style>none</bar-style></barline>
    </measure>
  </part>
</score-partwise>`;
}

/** An interval as a move of the hand in first position: from one spot to another. */
export interface IntervalShape {
  id: "second" | "third" | "fourth" | "fifth" | "sixth" | "octave";
  from: BoardSpot;
  to: BoardSpot;
}

/** One example of each interval, all with the notes of D major. */
export const INTERVALS: IntervalShape[] = [
  { id: "second", from: { string: 2, semitone: 2 }, to: { string: 2, semitone: 4 } },
  { id: "third", from: { string: 2, semitone: 2 }, to: { string: 2, semitone: 5 } },
  { id: "fourth", from: { string: 1, semitone: 2 }, to: { string: 2, semitone: 0 } },
  { id: "fifth", from: { string: 1, semitone: 4 }, to: { string: 2, semitone: 4 } },
  { id: "sixth", from: { string: 0, semitone: 0 }, to: { string: 1, semitone: 2 } },
  { id: "octave", from: { string: 0, semitone: 0 }, to: { string: 1, semitone: 5 } },
];
export const INTERVAL_KEY = HAND_KEYS[1];

export const spotMidi = (spot: BoardSpot) => OPEN_STRINGS[spot.string] + spot.semitone;

/** The two notes of an interval side by side, with their own accidentals and no key or time signature. */
export function intervalXml(interval: IntervalShape): string {
  const notes = [interval.from, interval.to]
    .map((spot) => {
      const s = spellInKey(INTERVAL_KEY, spotMidi(spot));
      return (
        `<note><pitch><step>${s.step}</step>${s.alter ? `<alter>${s.alter}</alter>` : ""}<octave>${s.octave}</octave></pitch>` +
        `<duration>4</duration><type>whole</type>${s.alter ? `<accidental>${s.alter > 0 ? "sharp" : "flat"}</accidental>` : ""}</note>`
      );
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Violin</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time print-object="no"><beats>8</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      ${notes}
      <barline location="right"><bar-style>none</bar-style></barline>
    </measure>
  </part>
</score-partwise>`;
}
