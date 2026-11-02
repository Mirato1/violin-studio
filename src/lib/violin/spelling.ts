/** Keys for the fingerboard reference and note spelling that follows the key signature. */

export interface KeyDef {
  id: string;
  /** Pitch class of the tonic (C = 0). */
  tonic: number;
  mode: "major" | "minor";
  /** Spell accidentals as flats (true) or sharps (false). */
  flats: boolean;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

export const KEYS: KeyDef[] = [
  { id: "c-major", tonic: 0, mode: "major", flats: false },
  { id: "g-major", tonic: 7, mode: "major", flats: false },
  { id: "d-major", tonic: 2, mode: "major", flats: false },
  { id: "a-major", tonic: 9, mode: "major", flats: false },
  { id: "e-major", tonic: 4, mode: "major", flats: false },
  { id: "f-major", tonic: 5, mode: "major", flats: true },
  { id: "bb-major", tonic: 10, mode: "major", flats: true },
  { id: "a-minor", tonic: 9, mode: "minor", flats: false },
  { id: "e-minor", tonic: 4, mode: "minor", flats: false },
  { id: "d-minor", tonic: 2, mode: "minor", flats: true },
  { id: "g-minor", tonic: 7, mode: "minor", flats: true },
];

export function scalePitchClasses(key: KeyDef): Set<number> {
  return new Set((key.mode === "major" ? MAJOR : MINOR).map((i) => (key.tonic + i) % 12));
}

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
/** Default spelling when no key is chosen: the usual violin choices. */
const NEUTRAL = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];

export interface Spelled {
  /** Letter plus accidental, e.g. "F#", "Bb". */
  display: string;
  octave: number;
  accidental?: "sharp" | "flat";
}

export function spell(midi: number, flats: boolean | null): Spelled {
  const pc = ((midi % 12) + 12) % 12;
  const display = (flats == null ? NEUTRAL : flats ? FLATS : SHARPS)[pc];
  // B# / Cb never occur in these tables, so the octave is the MIDI octave.
  const octave = Math.floor(midi / 12) - 1;
  const accidental = display.endsWith("#") ? "sharp" : display.endsWith("b") ? "flat" : undefined;
  return { display, octave, accidental };
}
