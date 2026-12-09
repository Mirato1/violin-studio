import type { Melody } from "@/lib/score/melody";
import { DOUBLE_BAR, REPEAT_END, REPEAT_START, endingEnd, endingStart, type SignExample } from "./notation";

/** Two bars in D major unless a sign needs something else. */
const melody = (bars: string, rest: Partial<Melody> = {}): Melody => ({ fifths: 2, mode: "major", time: [4, 4], tempo: 84, bars, ...rest });

/** The signs a beginner meets on a violin part, grouped by what they tell you to do. */
export const SIGN_GROUPS: { id: string; signs: SignExample[] }[] = [
  {
    id: "bow",
    signs: [
      { id: "bowing", melody: melody("D4q!d E4q!u F#4q!d G4q!u | A4h!d A4h!u") },
      { id: "slur", melody: melody("(D4q E4q F#4q G4q) | (A4q G4q) (F#4q E4q)") },
      { id: "tie", melody: melody("A4q B4q C#5q D5q~ | D5q C#5q B4h") },
      { id: "staccato", melody: melody("D4q!s F#4q!s A4q!s F#4q!s | D4q!s F#4q!s A4h") },
      { id: "slurredStaccato", melody: melody("(D4q!ds E4q!s F#4q!s G4q!s) | (A4q!us G4q!s F#4q!s E4q!s)") },
      { id: "accent", melody: melody("D4q!a D4q A4q!a A4q | F#4q!a F#4q D4h!a") },
      { id: "tenuto", melody: melody("A4q!t B4q!t C#5q!t D5q!t | E5h!t C#5h!t") },
    ],
  },
  {
    id: "hand",
    signs: [
      { id: "fingering", melody: melody("A4q!0 B4q!1 C#5q!2 D5q!3 | E5q!4 D5q!3 E5h!0"), silent: true },
      {
        id: "strings",
        melody: melody("D4q E4q F#4q G4q | D4h!4 B3h"),
        marks: [
          { at: 0, words: "III" },
          { at: 4, words: "sul G", italic: true },
        ],
        silent: true,
      },
      {
        id: "pizzicato",
        melody: melody("D4q F#4q A4q F#4q | D4h A4h"),
        marks: [
          { at: 0, words: "pizz.", italic: true, technique: "pizz" },
          { at: 4, words: "arco", italic: true, technique: "arco" },
        ],
      },
    ],
  },
  {
    id: "expression",
    signs: [
      {
        id: "dynamics",
        melody: melody("A4q B4q C#5q | A4q B4q C#5q | A4q B4q C#5q", { time: [3, 4] }),
        marks: [
          { at: 0, dynamic: "p" },
          { at: 3, dynamic: "mf" },
          { at: 6, dynamic: "f" },
        ],
      },
      {
        id: "hairpins",
        melody: melody("D4q E4q F#4q G4q | A4q G4q F#4q E4q | D4w"),
        marks: [
          { at: 0, dynamic: "p" },
          { at: 0, wedge: "crescendo", until: 4 },
          { at: 4, dynamic: "f" },
          { at: 4, wedge: "diminuendo", until: 8 },
          { at: 8, dynamic: "p" },
        ],
      },
      { id: "fermata", melody: melody("D4q F#4q A4q D5q | C#5h D5h!f") },
    ],
  },
  {
    id: "route",
    signs: [
      {
        id: "repeat",
        melody: melody("D4q F#4q A4q F#4q | E4q G4q E4h"),
        barStart: { 0: REPEAT_START },
        barEnd: { 1: REPEAT_END },
        order: [0, 1, 0, 1],
      },
      {
        id: "endings",
        melody: melody("D4q E4q F#4q G4q | A4q F#4q E4h | A4q F#4q D4h"),
        barStart: { 1: endingStart(1), 2: endingStart(2) },
        barEnd: { 1: endingEnd(1, true), 2: endingEnd(2, false) },
        order: [0, 1, 0, 2],
      },
      {
        id: "daCapo",
        melody: melody("D4q F#4q | D4h | E4q G4q | A4h", { time: [2, 4] }),
        marks: [
          { at: 2, words: "Fine", italic: true },
          { at: 5, words: "D.C. al Fine", italic: true },
        ],
        barEnd: { 1: DOUBLE_BAR },
        order: [0, 1, 2, 3, 0, 1],
      },
    ],
  },
];

export const SIGNS: SignExample[] = SIGN_GROUPS.flatMap((g) => g.signs);
