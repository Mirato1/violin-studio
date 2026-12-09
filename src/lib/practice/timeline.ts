import type { TimeMapEntry } from "verovio";

/** Times are in quarter notes from the start of the piece (tempo-independent). */
export interface TimelineNote {
  id: string;
  midi: number;
  start: number;
  end: number;
  measureId: string;
  /** Staff the note is written on: on a grand staff 1 is the right hand and 2 the left. */
  staff: number;
}

export interface TimelineMeasure {
  id: string;
  start: number;
  end: number;
}

export interface Timeline {
  notes: TimelineNote[];
  measures: TimelineMeasure[];
  length: number;
  /** Tempo written in the score (quarter = n), or null. */
  tempo: number | null;
}

/** Build a playback timeline from Verovio's timemap and the notes' MIDI pitches (and staves, when there are two). */
export function buildTimeline(timemap: TimeMapEntry[], midiById: Map<string, number>, staffById?: Map<string, number>): Timeline {
  const notes: TimelineNote[] = [];
  const measures: TimelineMeasure[] = [];
  const open = new Map<string, { start: number; measureId: string }>();
  let measureId = "";
  let length = 0;
  let tempo: number | null = null;

  for (const entry of timemap) {
    const q = entry.qstamp ?? 0;
    length = Math.max(length, q);
    if (tempo == null && entry.tempo) tempo = entry.tempo;

    if (entry.measureOn) {
      const last = measures[measures.length - 1];
      if (last) last.end = q;
      measureId = entry.measureOn;
      measures.push({ id: measureId, start: q, end: q });
    }
    for (const id of entry.off ?? []) {
      const o = open.get(id);
      const midi = midiById.get(id);
      if (o && midi != null && q > o.start) notes.push({ id, midi, start: o.start, end: q, measureId: o.measureId, staff: staffById?.get(id) ?? 1 });
      open.delete(id);
    }
    for (const id of entry.on ?? []) open.set(id, { start: q, measureId });
  }

  const last = measures[measures.length - 1];
  if (last) last.end = length;
  notes.sort((a, b) => a.start - b.start);
  return { notes, measures, length, tempo };
}

/** Notes sounding at quarter position `q`. */
export function notesAt(timeline: Timeline, q: number): TimelineNote[] {
  const out: TimelineNote[] = [];
  for (const n of timeline.notes) {
    if (n.start > q) break;
    if (q < n.end) out.push(n);
  }
  return out;
}
