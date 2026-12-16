/**
 * Note-reading quizzes over a real score (browser-only: relies on DOMParser).
 * Works on MusicXML already passed through `stampIds`, so every note has a `vs-n…` id that
 * survives into Verovio's SVG.
 */
import { keyAlterations } from "@/lib/score/melody";

export type Letter = "C" | "D" | "E" | "F" | "G" | "A" | "B";
export const LETTERS: Letter[] = ["C", "D", "E", "F", "G", "A", "B"];
export type Alter = -1 | 0 | 1;

/** Why a note sounds altered (or natural) when that isn't obvious from the notehead alone. */
export type AlterReason =
  /** An accidental is printed right next to the note. */
  | "written"
  /** The key signature alters it. */
  | "key"
  /** An earlier accidental in the same bar still applies. */
  | "carried"
  | null;

export interface QuizNote {
  id: string;
  /** Index of the bar in the part (0-based, document order). */
  measure: number;
  step: Letter;
  alter: Alter;
  octave: number;
  midi: number;
  reason: AlterReason;
}

export interface ScoreFacts {
  notes: QuizNote[];
  measureCount: number;
  keyFifths: number;
  mode: string | null;
  time: [number, number] | null;
}

const SEMITONE: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function parse(xml: string): XMLDocument {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("invalid_musicxml");
  return doc;
}

const text = (el: Element | null | undefined, sel: string) => el?.querySelector(sel)?.textContent?.trim() ?? "";

/** Every note a reader could be asked about: pitched, attacked (not a tie continuation), not grace, not in a chord. */
export function analyzeScore(xml: string): ScoreFacts {
  const doc = parse(xml);
  const part = doc.querySelector("part");
  const measures = part ? Array.from(part.querySelectorAll(":scope > measure")) : [];
  const notes: QuizNote[] = [];

  let fifths = Number(text(part, "attributes key fifths") || 0);
  const firstMode = text(part, "attributes key mode") || null;
  const beats = Number(text(part, "attributes time beats"));
  const beatType = Number(text(part, "attributes time beat-type"));
  const startFifths = fifths;

  measures.forEach((measure, mIndex) => {
    const carried = new Map<string, number>();
    const children = Array.from(measure.children);

    children.forEach((child, i) => {
      if (child.tagName === "attributes") {
        const f = child.querySelector("key fifths")?.textContent;
        if (f != null && f !== "") fifths = Number(f);
        return;
      }
      if (child.tagName !== "note") return;

      const pitch = child.querySelector(":scope > pitch");
      if (!pitch) return;
      const step = text(pitch, "step") as Letter;
      if (!(step in SEMITONE)) return;
      const alter = Math.round(Number(text(pitch, "alter") || 0));
      const octave = Number(text(pitch, "octave"));
      const stepOctave = `${step}${octave}`;
      const written = !!child.querySelector(":scope > accidental");
      if (written) carried.set(stepOctave, alter);

      const isChord =
        !!child.querySelector(":scope > chord") ||
        children.slice(i + 1).find((c) => c.tagName === "note")?.querySelector(":scope > chord") != null;
      const ties = Array.from(child.querySelectorAll(":scope > tie")).map((t) => t.getAttribute("type"));
      const tieContinuation = ties.includes("stop") && !ties.includes("start");
      const skip =
        isChord ||
        tieContinuation ||
        !!child.querySelector(":scope > grace") ||
        !!child.querySelector(":scope > cue") ||
        Math.abs(alter) > 1 ||
        !child.getAttribute("id");
      if (skip) return;

      const fromKey = keyAlterations(fifths)[step];
      let reason: AlterReason = null;
      if (written) reason = "written";
      else if (carried.has(stepOctave) && carried.get(stepOctave) === alter && alter !== fromKey) reason = "carried";
      else if (alter !== 0 && alter === fromKey) reason = "key";

      notes.push({
        id: child.getAttribute("id")!,
        measure: mIndex,
        step,
        alter: alter as Alter,
        octave,
        midi: SEMITONE[step] + alter + (octave + 1) * 12,
        reason,
      });
    });
  });

  return {
    notes,
    measureCount: measures.length,
    keyFifths: startFifths,
    mode: firstMode,
    time: beats && beatType ? [beats, beatType] : null,
  };
}

/** MusicXML <attributes> children, in schema order. */
const ATTRIBUTE_ORDER = ["divisions", "key", "time", "staves", "part-symbol", "instruments", "clef", "staff-details", "transpose"];

/**
 * Keep only bars `from`..`to` (inclusive, 0-based). The first kept bar gets the clef, key,
 * time and divisions in force at that point, so the excerpt reads like the page it came from.
 */
export function excerptMeasures(xml: string, from: number, to: number): string {
  const doc = parse(xml);
  const part = doc.querySelector("part");
  if (!part) return xml;
  const measures = Array.from(part.querySelectorAll(":scope > measure"));

  const inForce = new Map<string, Element>();
  measures.slice(0, from + 1).forEach((m) => {
    for (const attrs of Array.from(m.querySelectorAll(":scope > attributes"))) {
      for (const child of Array.from(attrs.children)) inForce.set(child.tagName, child.cloneNode(true) as Element);
    }
  });

  measures.forEach((m, i) => {
    if (i < from || i > to) m.remove();
  });

  const first = measures[from];
  if (first) {
    let attrs = first.querySelector(":scope > attributes");
    if (!attrs) {
      attrs = doc.createElement("attributes");
      first.insertBefore(attrs, first.firstChild);
    }
    for (const [tag, el] of inForce) {
      if (!ATTRIBUTE_ORDER.includes(tag)) continue;
      attrs.querySelector(`:scope > ${tag}`)?.remove();
      attrs.appendChild(el);
    }
    const sorted = Array.from(attrs.children).sort(
      (a, b) => rank(a.tagName) - rank(b.tagName)
    );
    sorted.forEach((el) => attrs.appendChild(el));
    // A pickup bar cut from the middle of a piece would otherwise be stretched to a full bar.
    first.removeAttribute("implicit");
  }

  // Layout hints from the original engraving don't apply to a few bars.
  part.querySelectorAll("print").forEach((p) => p.remove());

  return new XMLSerializer().serializeToString(doc);
}

function rank(tag: string) {
  const i = ATTRIBUTE_ORDER.indexOf(tag);
  return i === -1 ? ATTRIBUTE_ORDER.length : i;
}

export interface Question {
  /** Notes to name, in reading order. */
  notes: QuizNote[];
  /** Bars to show (inclusive). */
  from: number;
  to: number;
}

/** Bars shown around the question: one before for context, at least four in all. */
const WINDOW = 4;

/**
 * A run of `length` consecutive notes spanning at most three bars. With `preferAltered`, about a
 * third of single-note questions land on a note whose accidental comes from somewhere else
 * (key signature or an earlier accidental), which is where reading usually goes wrong.
 */
export function pickQuestion(
  facts: ScoreFacts,
  length: number,
  { preferAltered = true, avoid }: { preferAltered?: boolean; avoid?: string } = {}
): Question | null {
  const { notes } = facts;
  if (notes.length < length) return null;

  const starts: number[] = [];
  for (let i = 0; i + length <= notes.length; i++) {
    if (notes[i + length - 1].measure - notes[i].measure <= 2 && notes[i].id !== avoid) starts.push(i);
  }
  if (!starts.length) return null;

  let pool = starts;
  if (preferAltered && Math.random() < 0.35) {
    const altered = starts.filter((i) => notes.slice(i, i + length).some((n) => n.reason === "key" || n.reason === "carried"));
    if (altered.length) pool = altered;
  }
  const start = pool[Math.floor(Math.random() * pool.length)];
  const chosen = notes.slice(start, start + length);

  const last = facts.measureCount - 1;
  let from = Math.max(0, chosen[0].measure - 1);
  let to = Math.max(chosen[chosen.length - 1].measure, from + WINDOW - 1);
  to = Math.min(to, last);
  from = Math.max(0, Math.min(from, to - WINDOW + 1));
  return { notes: chosen, from, to };
}

/** Most notes asked at once when reading a piece from start to end. */
const WALK_MAX = 8;
/** A stretch stops at the first barline once it holds this many notes. */
const WALK_MIN = 4;

/**
 * The next stretch when reading a whole piece in order, starting at note `start`: whole bars,
 * at least four notes when the bars are sparse, never more than eight or than two bars.
 * Null once every note has been read.
 */
export function walkQuestion(facts: ScoreFacts, start: number): Question | null {
  const { notes } = facts;
  if (start < 0 || start >= notes.length) return null;
  const first = notes[start];
  let end = start;
  while (end < notes.length && end - start < WALK_MAX) {
    const n = notes[end];
    if (n.measure !== notes[end - 1]?.measure && end > start && (end - start >= WALK_MIN || n.measure - first.measure >= 2)) break;
    end++;
  }
  const chosen = notes.slice(start, end);

  const last = facts.measureCount - 1;
  let from = Math.max(0, chosen[0].measure - 1);
  let to = Math.max(chosen[chosen.length - 1].measure, from + WINDOW - 1);
  to = Math.min(to, last);
  from = Math.max(0, Math.min(from, to - WINDOW + 1));
  return { notes: chosen, from, to };
}

export interface Answer {
  step: Letter;
  alter: Alter;
  /** Answered on the violin: the first pitch held (MIDI), so a wrong octave is a wrong note. */
  heard?: number;
  /** Not answered: the time ran out, or the reader skipped it. */
  missed?: "time" | "skip";
}

export function isCorrect(note: QuizNote, answer: Answer, withAccidentals: boolean) {
  if (answer.missed) return false;
  if (answer.heard != null) return answer.heard === note.midi;
  return note.step === answer.step && (!withAccidentals || note.alter === answer.alter);
}
