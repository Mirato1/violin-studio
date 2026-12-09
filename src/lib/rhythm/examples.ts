import type { RhythmExample } from "./notation";

const FIGURE_BPM = 72;

/** The five figures, longest first: the note with its rest, and one 4/4 bar filled with it. */
export const FIGURES: { id: string; beats: string; perBar: number; glyph: RhythmExample; bar: RhythmExample }[] = (
  [
    ["whole", "w", "4", 1],
    ["half", "h", "2", 2],
    ["quarter", "q", "1", 4],
    ["eighth", "e", "½", 8],
    ["sixteenth", "s", "¼", 16],
  ] as const
).map(([id, dur, beats, perBar]) => ({
  id,
  beats,
  perBar,
  glyph: { id: `figure-${id}-glyph`, time: [4, 4], bpm: FIGURE_BPM, bars: `${dur} r${dur}`, bare: true },
  bar: { id: `figure-${id}`, time: [4, 4], bpm: FIGURE_BPM, bars: Array(perBar).fill(dur).join(" ") },
}));

/** Two bars of plain pulses in each time signature. */
export const METERS: (RhythmExample & { label: string })[] = [
  { id: "meter-2-4", label: "2/4", time: [2, 4], bpm: 84, bars: "q q | q q", counts: "1 2 | 1 2" },
  { id: "meter-3-4", label: "3/4", time: [3, 4], bpm: 84, bars: "q q q | q q q", counts: "1 2 3 | 1 2 3" },
  { id: "meter-4-4", label: "4/4", time: [4, 4], bpm: 72, bars: "q q q q | q q q q", counts: "1 2 3 4 | 1 2 3 4" },
  { id: "meter-6-8", label: "6/8", time: [6, 8], bpm: 52, bars: "e e e e e e | e e e e e e", counts: "1 2 3 4 5 6 | 1 2 3 4 5 6" },
];

export const DOT: RhythmExample = { id: "dot", time: [4, 4], bpm: 72, bars: "h. q | h h", counts: "1-2-3 4 | 1-2 3-4" };

export const TIE: RhythmExample = { id: "tie", time: [4, 4], bpm: 72, bars: "q q q q~ | q q h", counts: "1 2 3 4 | (–) 2 3-4" };

/** Patterns to count out loud, easiest first. */
export const COUNTING: RhythmExample[] = [
  { id: "eighths", time: [4, 4], bpm: 72, bars: "q q e e e e | e e e e q q", counts: "1 2 3 y 4 y | 1 y 2 y 3 4" },
  {
    id: "sixteenths",
    time: [4, 4],
    bpm: 60,
    bars: "s s s s s s s s q q | q s s s s h",
    counts: "1 e y a 2 e y a 3 4 | 1 2 e y a 3",
  },
  { id: "dotted", time: [4, 4], bpm: 60, bars: "e. s e. s q q | e. s e. s h", counts: "1 a 2 a 3 4 | 1 a 2 a 3" },
  { id: "syncopation", time: [4, 4], bpm: 72, bars: "e q e q q | e q e h", counts: "1 y y 3 4 | 1 y y 3" },
];
