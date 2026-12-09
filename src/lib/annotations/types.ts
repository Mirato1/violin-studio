/**
 * A score's annotations. Notes and measures are referenced by the ids that
 * `stampIds` writes into the MusicXML (`vs-n12`, `vs-m3`), so marks survive
 * re-layout, zoom and screen size changes.
 */

export type Bowing = "down" | "up";

export interface NoteMarks {
  /** 0 = open string, 1–4 = finger (1–5 on the piano). Overrides the suggestion and the file's own fingering. */
  finger?: number;
  bow?: Bowing;
}

export interface MarginNote {
  id: string;
  noteId: string;
  /** Printed bar number, for the "c. 12" label. */
  measure: string;
  text: string;
  createdAt: string;
}

export type InkTool = "pencil" | "highlighter";

export interface InkStroke {
  id: string;
  tool: InkTool;
  measureId: string;
  /**
   * Points relative to the measure's staff: x as a fraction of the staff width,
   * y as a fraction of the staff height (0 = top line, 1 = bottom line).
   */
  points: [number, number][];
}

export interface AnnotationDoc {
  version: 1;
  notes: Record<string, NoteMarks>;
  margin: MarginNote[];
  ink: InkStroke[];
}

export const emptyAnnotations = (): AnnotationDoc => ({ version: 1, notes: {}, margin: [], ink: [] });

const ID = /^vs-[nm]\d{1,6}$/;
const MAX_STROKES = 5000;
const MAX_POINTS = 2000;

/** Validate and normalise untrusted JSON into an AnnotationDoc (drops anything malformed). */
export function sanitizeAnnotations(input: unknown): AnnotationDoc {
  const doc = emptyAnnotations();
  if (!input || typeof input !== "object") return doc;
  const raw = input as Record<string, unknown>;

  if (raw.notes && typeof raw.notes === "object") {
    for (const [noteId, value] of Object.entries(raw.notes as Record<string, unknown>)) {
      if (!ID.test(noteId) || !value || typeof value !== "object") continue;
      const v = value as Record<string, unknown>;
      const marks: NoteMarks = {};
      if (typeof v.finger === "number" && Number.isInteger(v.finger) && v.finger >= 0 && v.finger <= 5) {
        marks.finger = v.finger;
      }
      if (v.bow === "up" || v.bow === "down") marks.bow = v.bow;
      if (Object.keys(marks).length) doc.notes[noteId] = marks;
    }
  }

  if (Array.isArray(raw.margin)) {
    for (const m of raw.margin.slice(0, 1000)) {
      if (!m || typeof m !== "object") continue;
      const v = m as Record<string, unknown>;
      if (typeof v.id !== "string" || typeof v.noteId !== "string" || !ID.test(v.noteId)) continue;
      if (typeof v.text !== "string" || !v.text.trim()) continue;
      doc.margin.push({
        id: v.id.slice(0, 64),
        noteId: v.noteId,
        measure: typeof v.measure === "string" ? v.measure.slice(0, 16) : "",
        text: v.text.slice(0, 2000),
        createdAt: typeof v.createdAt === "string" ? v.createdAt.slice(0, 40) : new Date().toISOString(),
      });
    }
  }

  if (Array.isArray(raw.ink)) {
    for (const s of raw.ink.slice(0, MAX_STROKES)) {
      if (!s || typeof s !== "object") continue;
      const v = s as Record<string, unknown>;
      if (typeof v.id !== "string" || typeof v.measureId !== "string" || !ID.test(v.measureId)) continue;
      if (v.tool !== "pencil" && v.tool !== "highlighter") continue;
      if (!Array.isArray(v.points)) continue;
      const points = v.points
        .slice(0, MAX_POINTS)
        .filter(
          (p): p is [number, number] =>
            Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n))
        )
        .map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4] as [number, number]);
      if (points.length < 2) continue;
      doc.ink.push({ id: v.id.slice(0, 64), tool: v.tool, measureId: v.measureId, points });
    }
  }

  return doc;
}
