/** First piano exercises: the five-finger position, one-octave scales and the three main chords. */

export type Hand = "right" | "left";

export interface PianoExercise {
  id: "five" | "c-major" | "g-major" | "d-major" | "f-major";
  /** Spell black keys as flats. */
  flats: boolean;
  /** MIDI notes and the finger for each (1 = thumb, 5 = little finger), per hand. */
  right: { notes: number[]; fingers: number[] };
  left: { notes: number[]; fingers: number[] };
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
const scale = (tonic: number) => MAJOR.map((i) => tonic + i);

const RIGHT_STANDARD = [1, 2, 3, 1, 2, 3, 4, 5];
const LEFT_STANDARD = [5, 4, 3, 2, 1, 3, 2, 1];

export const EXERCISES: PianoExercise[] = [
  {
    id: "five",
    flats: false,
    right: { notes: [60, 62, 64, 65, 67, 65, 64, 62, 60], fingers: [1, 2, 3, 4, 5, 4, 3, 2, 1] },
    left: { notes: [48, 50, 52, 53, 55, 53, 52, 50, 48], fingers: [5, 4, 3, 2, 1, 2, 3, 4, 5] },
  },
  {
    id: "c-major",
    flats: false,
    right: { notes: scale(60), fingers: RIGHT_STANDARD },
    left: { notes: scale(48), fingers: LEFT_STANDARD },
  },
  {
    id: "g-major",
    flats: false,
    right: { notes: scale(67), fingers: RIGHT_STANDARD },
    left: { notes: scale(55), fingers: LEFT_STANDARD },
  },
  {
    id: "d-major",
    flats: false,
    right: { notes: scale(62), fingers: RIGHT_STANDARD },
    left: { notes: scale(50), fingers: LEFT_STANDARD },
  },
  {
    id: "f-major",
    flats: true,
    // The exception: the 4th finger takes B flat, so the thumb only passes at C.
    right: { notes: scale(65), fingers: [1, 2, 3, 4, 1, 2, 3, 4] },
    left: { notes: scale(53), fingers: LEFT_STANDARD },
  },
];

export interface ChordKey {
  id: "c-major" | "g-major" | "f-major";
  flats: boolean;
  /** Root-position triads on the 1st, 4th and 5th degrees. */
  chords: [number[], number[], number[]];
}

const triad = (root: number, third: number, fifth: number) => [root, third, fifth];

export const CHORD_KEYS: ChordKey[] = [
  { id: "c-major", flats: false, chords: [triad(60, 64, 67), triad(65, 69, 72), triad(67, 71, 74)] },
  { id: "g-major", flats: false, chords: [triad(67, 71, 74), triad(72, 76, 79), triad(74, 78, 81)] },
  { id: "f-major", flats: true, chords: [triad(65, 69, 72), triad(70, 74, 77), triad(72, 76, 79)] },
];

export const DEGREES = ["I", "IV", "V"] as const;
