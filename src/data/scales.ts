import type { CatalogEntry } from "./catalog";

/**
 * Scales and arpeggios as ordinary catalog scores, so they get the loop, tempo trainer, drone and
 * intonation feedback. Every note is derived from the tonic and the mode; nothing is typed by hand.
 *
 * Minor scales are melodic: raised 6th and 7th going up, natural coming down.
 */

type Mode = "major" | "minor";
type Octaves = 1 | 2;

interface Key {
  /** Tonic letter and its alteration (-1 for B♭). */
  letter: string;
  alter: number;
  mode: Mode;
  /** Key signature: sharps (positive) or flats (negative). */
  fifths: number;
  /** Octave of the starting tonic. */
  octave: number;
  name: { es: string; en: string };
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL = [0, 2, 4, 5, 7, 9, 11]; // semitones above C for each letter
const ACCIDENTAL: Record<number, string> = { [-2]: "bb", [-1]: "b", 0: "", 1: "#", 2: "##" };

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MELODIC_UP = [0, 2, 3, 5, 7, 9, 11];
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10];

const key = (letter: string, alter: number, mode: Mode, fifths: number, octave: number, es: string, en: string): Key => ({
  letter,
  alter,
  mode,
  fifths,
  octave,
  name: { es, en },
});

/** One octave in first position. */
const ONE_OCTAVE: Key[] = [
  key("G", 0, "major", 1, 3, "sol mayor", "G major"),
  key("D", 0, "major", 2, 4, "re mayor", "D major"),
  key("A", 0, "major", 3, 4, "la mayor", "A major"),
  key("C", 0, "major", 0, 4, "do mayor", "C major"),
  key("F", 0, "major", -1, 4, "fa mayor", "F major"),
  key("B", -1, "major", -2, 3, "si♭ mayor", "B♭ major"),
  key("A", 0, "minor", 0, 4, "la menor", "A minor"),
  key("E", 0, "minor", 1, 4, "mi menor", "E minor"),
  key("D", 0, "minor", -1, 4, "re menor", "D minor"),
  key("G", 0, "minor", -2, 3, "sol menor", "G minor"),
];

/** Two octaves that stay within positions 1–3 (G3 at the bottom, D6 at the top). */
const TWO_OCTAVES: Key[] = [
  key("G", 0, "major", 1, 3, "sol mayor", "G major"),
  key("A", 0, "major", 3, 3, "la mayor", "A major"),
  key("B", -1, "major", -2, 3, "si♭ mayor", "B♭ major"),
  key("C", 0, "major", 0, 4, "do mayor", "C major"),
  key("D", 0, "major", 2, 4, "re mayor", "D major"),
  key("G", 0, "minor", -2, 3, "sol menor", "G minor"),
  key("A", 0, "minor", 0, 3, "la menor", "A minor"),
];

/**
 * The note `degree` scale steps above the tonic (0 = tonic, 7 = the octave), spelled on its own
 * letter so each key reads as it is written: F♯ in G major, B♭ and E♭ in flat keys.
 */
function pitch(k: Key, intervals: number[], degree: number): string {
  const tonicIndex = LETTERS.indexOf(k.letter);
  const letterIndex = tonicIndex + degree;
  const letter = LETTERS[letterIndex % 7];
  const octave = k.octave + Math.floor(letterIndex / 7);
  const tonicSemitone = NATURAL[tonicIndex] + k.alter;
  const target = tonicSemitone + intervals[degree % 7] + 12 * Math.floor(degree / 7);
  const natural = NATURAL[letterIndex % 7] + 12 * Math.floor(letterIndex / 7);
  return `${letter}${ACCIDENTAL[target - natural]}${octave}`;
}

/** Quarter notes, four to a bar, with the last note lengthened to fill its bar. */
function bars(pitches: string[]): string {
  const out: string[][] = [];
  const body = pitches.slice(0, -1);
  const last = pitches[pitches.length - 1];
  for (let i = 0; i < body.length; i += 4) out.push(body.slice(i, i + 4).map((p) => `${p}q`));
  const tail = out[out.length - 1];
  if (!tail || tail.length === 4) out.push([`${last}w`]);
  else if (tail.length === 2) tail.push(`${last}h`);
  else if (tail.length === 3) tail.push(`${last}q`);
  else tail.push(`${last}h.`);
  return out.map((b) => b.join(" ")).join(" | ");
}

function scaleBars(k: Key, octaves: Octaves): string {
  const top = 7 * octaves;
  const up = k.mode === "major" ? MAJOR : MELODIC_UP;
  const down = k.mode === "major" ? MAJOR : NATURAL_MINOR;
  const pitches: string[] = [];
  for (let d = 0; d <= top; d++) pitches.push(pitch(k, up, d));
  for (let d = top - 1; d >= 0; d--) pitches.push(pitch(k, down, d));
  return bars(pitches);
}

function arpeggioBars(k: Key, octaves: Octaves): string {
  const intervals = k.mode === "major" ? MAJOR : NATURAL_MINOR;
  const degrees: number[] = [];
  for (let o = 0; o < octaves; o++) degrees.push(7 * o, 7 * o + 2, 7 * o + 4);
  degrees.push(7 * octaves);
  const upAndDown = [...degrees, ...degrees.slice(0, -1).reverse()];
  return bars(upAndDown.map((d) => pitch(k, intervals, d)));
}

function entries(k: Key, octaves: Octaves): CatalogEntry[] {
  const tonic = `${k.letter.toLowerCase()}${k.alter < 0 ? "b" : ""}`;
  const id = `${tonic}-${k.mode}-${octaves}`;
  const span = {
    es: octaves === 1 ? "1 octava" : "2 octavas",
    en: octaves === 1 ? "1 octave" : "2 octaves",
  };
  // "sol menor" → "sol menor melódica"; "G minor" → "G melodic minor".
  const scaleName =
    k.mode === "minor"
      ? { es: `${k.name.es} melódica`, en: k.name.en.replace("minor", "melodic minor") }
      : k.name;
  const shared = {
    composer: "",
    level: octaves === 1 ? ("beginner" as const) : ("intermediate" as const),
    kind: "scale" as const,
  };
  const melody = { fifths: k.fifths, mode: k.mode, time: [4, 4] as [number, number] };

  return [
    {
      ...shared,
      slug: `scale-${id}`,
      title: { es: `Escala de ${scaleName.es}, ${span.es}`, en: `${scaleName.en} scale, ${span.en}` },
      source: { melody: { ...melody, tempo: octaves === 1 ? 60 : 72, bars: scaleBars(k, octaves) } },
    },
    {
      ...shared,
      slug: `arpeggio-${id}`,
      title: { es: `Arpegio de ${k.name.es}, ${span.es}`, en: `${k.name.en} arpeggio, ${span.en}` },
      source: { melody: { ...melody, tempo: 60, bars: arpeggioBars(k, octaves) } },
    },
  ];
}

/** A scale and an arpeggio per key, up and back down: one octave first, then two. */
export function scales(): CatalogEntry[] {
  return [...ONE_OCTAVE.flatMap((k) => entries(k, 1)), ...TWO_OCTAVES.flatMap((k) => entries(k, 2))];
}
