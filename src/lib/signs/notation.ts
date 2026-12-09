/**
 * Short notated examples for the glossary of score signs: a melody in the compact format plus the
 * marks that format does not cover (dynamics, hairpins, words, repeats), and what each one sounds
 * like when it is played.
 */
import { melodyNotes, melodyToMusicXml, type Melody } from "@/lib/score/melody";

export type Dynamic = "p" | "mf" | "f";

/** A mark attached to the note or rest with index `at` (counting every note and rest from 0). */
export type SignMark =
  | { at: number; dynamic: Dynamic }
  /** A hairpin from `at` up to the note `until`. */
  | { at: number; wedge: "crescendo" | "diminuendo"; until: number }
  /** Text above the staff; `technique` changes how the notes from here on are played. */
  | { at: number; words: string; italic?: boolean; technique?: "pizz" | "arco" };

export interface SignExample {
  id: string;
  melody: Melody;
  marks?: SignMark[];
  /** MusicXML barlines at the start / end of a bar: repeats and endings. */
  barStart?: Record<number, string>;
  barEnd?: Record<number, string>;
  /** Bars in the order they are played, when repeats send the reader back. */
  order?: number[];
  /** The sign makes no audible difference: no Listen button. */
  silent?: boolean;
}

export const REPEAT_START = `<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>`;
export const REPEAT_END = `<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>`;
export const DOUBLE_BAR = `<barline location="right"><bar-style>light-light</bar-style></barline>`;
export const endingStart = (number: 1 | 2) => `<barline location="left"><ending number="${number}" type="start"/></barline>`;
/** The first ending closes with a repeat; the last one is left open over the final barline. */
export const endingEnd = (number: 1 | 2, repeat: boolean) =>
  `<barline location="right"><bar-style>light-heavy</bar-style><ending number="${number}" type="${repeat ? "stop" : "discontinue"}"/>` +
  `${repeat ? `<repeat direction="backward"/>` : ""}</barline>`;

/** Id the engraved note number `index` of an example gets in the SVG. */
export const signNoteId = (exampleId: string, index: number) => `${exampleId}-n${index}`;

const direction = (placement: "above" | "below", content: string) =>
  `<direction placement="${placement}"><direction-type>${content}</direction-type></direction>`;

export function signToMusicXml(example: SignExample): string {
  const marks = example.marks ?? [];
  const before: Record<number, string> = {};
  const add = (at: number, xml: string) => (before[at] = (before[at] ?? "") + xml);

  // A hairpin closes before whatever starts on the same note.
  for (const m of marks) if ("wedge" in m) add(m.until, direction("below", `<wedge type="stop" number="1"/>`));
  for (const m of marks) if ("dynamic" in m) add(m.at, direction("below", `<dynamics><${m.dynamic}/></dynamics>`));
  for (const m of marks) if ("wedge" in m) add(m.at, direction("below", `<wedge type="${m.wedge}" number="1"/>`));
  for (const m of marks) {
    if ("words" in m) add(m.at, direction("above", `<words font-style="${m.italic ? "italic" : "normal"}">${m.words}</words>`));
  }

  return melodyToMusicXml(example.melody, {
    idPrefix: `${example.id}-n`,
    hideTempo: true,
    before,
    barStart: example.barStart,
    barEnd: example.barEnd,
  });
}

/** One bow stroke or pluck: a single attack, possibly moving through several pitches (a slur). */
export interface SignStroke {
  /** Seconds from the start of the example. */
  start: number;
  end: number;
  /** 0–1. */
  velocity: number;
  pluck: boolean;
  pitches: { time: number; midi: number }[];
}

export interface SignTimeline {
  strokes: SignStroke[];
  /** When each written note or rest begins, to follow it on the staff. */
  cues: { time: number; note: number }[];
  total: number;
}

const LEVEL: Record<Dynamic, number> = { p: 0.14, mf: 0.42, f: 0.95 };
const FERMATA_STRETCH = 2.2;

/** What an example sounds like: the signs turned into attacks, lengths and loudness. */
export function signTimeline(example: SignExample): SignTimeline {
  const notes = melodyNotes(example.melody);
  const marks = example.marks ?? [];
  const unit = 60 / example.melody.tempo / 4;

  // Loudness and technique of every written note.
  const level: number[] = [];
  const pluck: boolean[] = [];
  let currentLevel = LEVEL.mf;
  let plucking = false;
  notes.forEach((_, i) => {
    for (const m of marks) {
      if (m.at !== i) continue;
      if ("dynamic" in m) currentLevel = LEVEL[m.dynamic];
      if ("words" in m && m.technique) plucking = m.technique === "pizz";
    }
    level.push(currentLevel);
    pluck.push(plucking);
  });
  for (const m of marks) {
    if (!("wedge" in m)) continue;
    const from = level[m.at];
    const reaches = marks.some((d) => "dynamic" in d && d.at === m.until);
    const to = reaches ? level[m.until] : m.wedge === "crescendo" ? LEVEL.f : LEVEL.p;
    for (let i = m.at; i < m.until; i++) level[i] = from + ((to - from) * (i - m.at)) / (m.until - m.at);
  }

  const barCount = notes.length ? notes[notes.length - 1].bar + 1 : 0;
  const order = example.order ?? Array.from({ length: barCount }, (_, bar) => bar);

  const strokes: SignStroke[] = [];
  const cues: SignTimeline["cues"] = [];
  /** The stroke still sounding, how it ends, and the note it last reached. */
  let open: { stroke: SignStroke; written: number; gap: (length: number) => number; staccato: boolean } | null = null;
  const close = () => {
    if (open) open.stroke.end = open.written - open.gap(open.written - open.stroke.start);
    open = null;
  };

  let time = 0;
  for (const bar of order) {
    for (const note of notes) {
      if (note.bar !== bar) continue;
      const seconds = note.length * unit * (note.fermata ? FERMATA_STRETCH : 1);
      cues.push({ time, note: note.index });

      if (note.rest) {
        close();
      } else if (note.tied && open) {
        open.written = time + seconds;
      } else if (note.slurred && !note.slurStart && !note.staccato && open && !open.staccato && !pluck[note.index]) {
        // Legato: the bow keeps going and only the pitch changes.
        open.stroke.pitches.push({ time, midi: note.midi });
        open.written = time + seconds;
        open.gap = () => 0.03;
      } else {
        close();
        const stroke: SignStroke = {
          start: time,
          end: time + seconds,
          velocity: Math.min(1, level[note.index] * (note.accent ? 2.2 : 1)),
          pluck: pluck[note.index],
          pitches: [{ time, midi: note.midi }],
        };
        strokes.push(stroke);
        open = {
          stroke,
          written: time + seconds,
          staccato: note.staccato,
          gap: note.staccato
            ? (length) => length * (note.slurred ? 0.45 : 0.62)
            : note.tenuto || note.fermata
              ? () => 0.02
              : note.accent
                ? (length) => length * 0.3
                : (length) => Math.min(length * 0.18, 0.1),
        };
      }
      time += seconds;
    }
  }
  close();

  return { strokes, cues, total: time };
}
