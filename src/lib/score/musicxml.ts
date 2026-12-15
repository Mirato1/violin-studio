/**
 * Browser-side MusicXML helpers (they rely on DOMParser / XMLSerializer).
 */
import { decompressMxlToXml, getMusicXmlPartInfo, type PartInfo } from "@/lib/musicxml/parser";
import type { NoteMarks } from "@/lib/annotations/types";
import { fingeringsOnString } from "@/lib/positions";
import type { ViolinString } from "@/types/violin";
import { suggestFingerings } from "./fingering";

export type { PartInfo };
export { getMusicXmlPartInfo as listParts };

const STEP_TO_SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function parse(xml: string): XMLDocument {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("invalid_musicxml");
  if (!doc.querySelector("score-partwise")) throw new Error("unsupported_musicxml");
  return doc;
}

const serialize = (doc: XMLDocument) => new XMLSerializer().serializeToString(doc);

/** Read an uploaded .musicxml / .xml / .mxl file (compressed or not) into a MusicXML string. */
export async function readScoreFile(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer, 0, 2);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  const xml = isZip ? await decompressMxlToXml(buffer) : new TextDecoder().decode(buffer);
  parse(xml); // validate
  return xml;
}

/** Keep a single part (by index) so the viewer shows just the violin line. */
export function extractPart(xml: string, partIndex: number): string {
  const doc = parse(xml);
  const parts = Array.from(doc.querySelectorAll("part"));
  if (parts.length <= 1) return xml;

  const keep = parts[partIndex] ?? parts[0];
  const keepId = keep.getAttribute("id");
  for (const part of parts) if (part !== keep) part.remove();
  for (const scorePart of Array.from(doc.querySelectorAll("part-list > score-part"))) {
    if (scorePart.getAttribute("id") !== keepId) scorePart.remove();
  }
  for (const group of Array.from(doc.querySelectorAll("part-list > part-group"))) group.remove();
  return serialize(doc);
}

export interface ScoreMetadata {
  title: string;
  composer: string;
  partName: string;
  keyFifths: number | null;
  mode: string | null;
  time: string | null;
}

export function readMetadata(xml: string): ScoreMetadata {
  const doc = parse(xml);
  const text = (selector: string) => doc.querySelector(selector)?.textContent?.trim() ?? "";
  const fifths = doc.querySelector("attributes key fifths")?.textContent;
  const beats = text("attributes time beats");
  const beatType = text("attributes time beat-type");

  return {
    title: text("work > work-title") || text("movement-title"),
    composer: text('identification > creator[type="composer"]'),
    partName: text("part-list > score-part > part-name"),
    keyFifths: fifths != null && fifths !== "" ? Number(fifths) : null,
    mode: text("attributes key mode") || null,
    time: beats && beatType ? `${beats}/${beatType}` : null,
  };
}

function midiOf(note: Element): number | null {
  const pitch = note.querySelector("pitch");
  if (!pitch) return null;
  const step = pitch.querySelector("step")?.textContent?.trim() ?? "";
  const alter = Number(pitch.querySelector("alter")?.textContent ?? 0);
  const octave = Number(pitch.querySelector("octave")?.textContent ?? 0);
  if (!(step in STEP_TO_SEMITONE)) return null;
  return STEP_TO_SEMITONE[step] + (octave + 1) * 12 + Math.round(alter);
}

function isTieContinuation(note: Element) {
  const ties = Array.from(note.querySelectorAll(":scope > tie")).map((t) => t.getAttribute("type"));
  return ties.includes("stop") && !ties.includes("start");
}

/** Child elements of <note> that must come after <notations> in MusicXML order. */
const AFTER_NOTATIONS = new Set(["lyric", "play", "listen"]);

function technicalOf(doc: XMLDocument, note: Element): Element {
  let notations = note.querySelector(":scope > notations");
  if (!notations) {
    notations = doc.createElement("notations");
    const after = Array.from(note.children).find((c) => AFTER_NOTATIONS.has(c.tagName));
    note.insertBefore(notations, after ?? null);
  }
  let technical = notations.querySelector(":scope > technical");
  if (!technical) {
    technical = doc.createElement("technical");
    notations.appendChild(technical);
  }
  return technical;
}

export interface FingeringLabels {
  /** Text placed above the staff when the hand changes position, e.g. "3.ª pos." */
  position: (position: number) => string;
}

/**
 * Give every note and measure a stable id (`vs-n0…`, `vs-m0…`) in document order.
 * Verovio keeps these ids in its SVG, which is how annotations find their notes.
 */
export function stampIds(xml: string): string {
  const doc = parse(xml);
  Array.from(doc.querySelectorAll("part note")).forEach((note, i) => note.setAttribute("id", `vs-n${i}`));
  Array.from(doc.querySelectorAll("part measure")).forEach((m, i) => m.setAttribute("id", `vs-m${i}`));
  return serialize(doc);
}

/** MIDI pitch of every pitched note, by the id written by `stampIds`. */
export function noteMidis(xml: string): Map<string, number> {
  const doc = parse(xml);
  const out = new Map<string, number>();
  for (const note of Array.from(doc.querySelectorAll("part note[id]"))) {
    const midi = midiOf(note);
    if (midi != null) out.set(note.getAttribute("id")!, midi);
  }
  return out;
}

/** Staff of every note written below the top one (a piano's left hand is staff 2), by the id from `stampIds`. */
export function noteStaves(xml: string): Map<string, number> {
  const doc = parse(xml);
  const out = new Map<string, number>();
  for (const staff of Array.from(doc.querySelectorAll("part note[id] > staff"))) {
    const n = Number(staff.textContent);
    if (n > 1) out.set(staff.parentElement!.getAttribute("id")!, n);
  }
  return out;
}

const BOW_TAG = { down: "down-bow", up: "up-bow" } as const;

/** Write the user's fingerings and bowings into the score; they replace whatever the file had. */
export function applyNoteMarks(xml: string, marks: Record<string, NoteMarks>): string {
  const ids = Object.keys(marks);
  if (ids.length === 0) return xml;
  const doc = parse(xml);

  for (const id of ids) {
    const note = doc.querySelector(`note[id="${id}"]`);
    const m = marks[id];
    if (!note) continue;

    if (m.finger != null) {
      const technical = technicalOf(doc, note);
      technical.querySelectorAll(":scope > fingering").forEach((f) => f.remove());
      const fingering = doc.createElement("fingering");
      fingering.setAttribute("placement", "above");
      fingering.textContent = String(m.finger);
      technical.appendChild(fingering);
    }

    if (m.bow) {
      const technical = technicalOf(doc, note);
      technical.querySelectorAll(":scope > up-bow, :scope > down-bow").forEach((b) => b.remove());
      technical.insertBefore(doc.createElement(BOW_TAG[m.bow]), technical.firstChild);
    }
  }

  return serialize(doc);
}

export interface NotePlacement {
  midi: number;
  /** Spelled as written, e.g. "F#5", "Bb4". */
  name: string;
  /** Where it is stopped on the violin; null outside the violin's range or in a chord. */
  string: ViolinString | null;
  finger: number | null;
  position: number;
}

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];

function spelledName(note: Element): string {
  const pitch = note.querySelector("pitch");
  const step = pitch?.querySelector("step")?.textContent?.trim() ?? "";
  const alter = Math.round(Number(pitch?.querySelector("alter")?.textContent ?? 0));
  const octave = pitch?.querySelector("octave")?.textContent?.trim() ?? "";
  return `${step}${alter > 0 ? "#".repeat(alter) : "b".repeat(-alter)}${octave}`;
}

/** Where a written finger stops this pitch: on the suggested string if it can, else on the nearest one that can. */
function placeFinger(midi: number, finger: number, near: ViolinString): { string: ViolinString; position: number } | null {
  const order = [...STRINGS].sort((a, b) => Math.abs(STRINGS.indexOf(a) - STRINGS.indexOf(near)) - Math.abs(STRINGS.indexOf(b) - STRINGS.indexOf(near)));
  for (const s of order) {
    const hit = fingeringsOnString(s, midi).find((w) => w.finger === finger);
    if (hit) return { string: s, position: hit.position };
  }
  return null;
}

/**
 * Where every note of a violin part is played: the suggested string, finger and position,
 * moved to follow a finger written in the file or by the user. Tied continuations repeat their note.
 */
export function notePlacements(xml: string, marks: Record<string, NoteMarks>): Map<string, NotePlacement> {
  const doc = parse(xml);
  const out = new Map<string, NotePlacement>();

  for (const part of Array.from(doc.querySelectorAll("part"))) {
    const all = Array.from(part.querySelectorAll("note[id]"));
    const targets: { note: Element; midi: number }[] = [];
    for (const note of all) {
      if (note.querySelector(":scope > rest") || note.querySelector(":scope > chord") || isTieContinuation(note)) continue;
      const midi = midiOf(note);
      if (midi != null) targets.push({ note, midi });
    }
    const suggestions = suggestFingerings(targets.map((t) => t.midi));
    const placed = new Map<Element, NotePlacement>();
    targets.forEach(({ note, midi }, i) => {
      const s = suggestions[i];
      const id = note.getAttribute("id")!;
      const written = marks[id]?.finger ?? Number(note.querySelector("technical > fingering")?.textContent ?? NaN);
      let place: NotePlacement = { midi, name: spelledName(note), string: s?.string ?? null, finger: s?.finger ?? null, position: s?.position ?? 1 };
      if (s && Number.isInteger(written) && written !== s.finger) {
        const moved = placeFinger(midi, written, s.string);
        if (moved) place = { ...place, ...moved, finger: written };
      }
      placed.set(note, place);
    });

    let last: NotePlacement | null = null;
    for (const note of all) {
      const midi = midiOf(note);
      if (midi == null) continue;
      const own = placed.get(note);
      if (own) last = own;
      const place = own ?? (isTieContinuation(note) && last?.midi === midi ? last : { midi, name: spelledName(note), string: null, finger: null, position: 1 });
      out.set(note.getAttribute("id")!, place);
    }
  }
  return out;
}

/**
 * Write suggested fingerings into the MusicXML as <fingering> elements so the engraver draws them.
 * Fingerings already present (in the file or entered by the user) are never overwritten.
 * Returns the ids of the notes that received a suggestion.
 */
export function addSuggestedFingerings(
  xml: string,
  labels: FingeringLabels
): { xml: string; suggested: string[] } {
  const doc = parse(xml);
  const suggested: string[] = [];

  for (const part of Array.from(doc.querySelectorAll("part"))) {
    const targets: { note: Element; midi: number }[] = [];
    for (const note of Array.from(part.querySelectorAll("note"))) {
      if (note.querySelector(":scope > rest") || note.querySelector(":scope > chord")) continue;
      if (isTieContinuation(note)) continue;
      const midi = midiOf(note);
      if (midi != null) targets.push({ note, midi });
    }

    const suggestions = suggestFingerings(targets.map((t) => t.midi));
    let lastPosition = 1;

    // Position of the next note that has a suggestion, for every index.
    const nextPosition: (number | null)[] = new Array(suggestions.length).fill(null);
    for (let i = suggestions.length - 2, upcoming: number | null = null; i >= 0; i--) {
      upcoming = suggestions[i + 1]?.position ?? upcoming;
      nextPosition[i] = upcoming;
    }
    // Only announce a shift the hand stays in for at least two notes; a single-note
    // excursion is clear enough from its finger number.
    const holdsPosition = (i: number, position: number) =>
      nextPosition[i] == null || nextPosition[i] === position;

    targets.forEach(({ note }, i) => {
      const s = suggestions[i];
      if (!s) return;
      if (note.querySelector("technical > fingering")) return;

      const technical = technicalOf(doc, note);
      const fingering = doc.createElement("fingering");
      fingering.setAttribute("placement", "above");
      fingering.textContent = String(s.finger);
      technical.appendChild(fingering);
      const id = note.getAttribute("id");
      if (id) suggested.push(id);

      if (s.position !== lastPosition && holdsPosition(i, s.position)) {
        const direction = doc.createElement("direction");
        direction.setAttribute("placement", "above");
        const type = doc.createElement("direction-type");
        const words = doc.createElement("words");
        words.setAttribute("font-size", "8");
        words.textContent = labels.position(s.position);
        type.appendChild(words);
        direction.appendChild(type);
        note.parentElement?.insertBefore(direction, note);
        lastPosition = s.position;
      }
    });
  }

  return { xml: serialize(doc), suggested };
}
