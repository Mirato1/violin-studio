/** Geometry of the engraved score, in pixels relative to the viewer container. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScoreLayout {
  /** Notehead box per note id (`vs-n12`). */
  notes: Map<string, Box>;
  /** Staff box per measure id (`vs-m3`): from the top line to the bottom line. */
  staves: Map<string, Box>;
  /** Printed bar number per measure id. */
  measureNumbers: Map<string, string>;
  /** Measure id that holds each note. */
  noteMeasure: Map<string, string>;
  /** A grand staff: each measure's box then spans both staves. */
  grand: boolean;
}

export function measureLayout(container: HTMLElement): ScoreLayout {
  const origin = container.getBoundingClientRect();
  const rel = (r: DOMRect): Box => ({
    x: r.left - origin.left,
    y: r.top - origin.top,
    w: r.width,
    h: r.height,
  });

  const notes = new Map<string, Box>();
  const staves = new Map<string, Box>();
  const measureNumbers = new Map<string, string>();
  const noteMeasure = new Map<string, string>();
  let grand = false;

  for (const measure of Array.from(container.querySelectorAll<SVGGElement>('g.measure[id^="vs-m"]'))) {
    measureNumbers.set(measure.id, measure.dataset.n ?? "");
    const lines = measure.querySelectorAll<SVGPathElement>("g.staff > path");
    grand ||= measure.querySelectorAll("g.staff").length > 1;
    if (lines.length >= 2) {
      const top = rel(lines[0].getBoundingClientRect());
      const bottom = rel(lines[lines.length - 1].getBoundingClientRect());
      staves.set(measure.id, {
        x: top.x,
        y: top.y + top.h / 2,
        w: top.w,
        h: bottom.y + bottom.h / 2 - (top.y + top.h / 2),
      });
    }
    for (const note of Array.from(measure.querySelectorAll<SVGGElement>('g.note[id^="vs-n"]'))) {
      noteMeasure.set(note.id, measure.id);
      const head = note.querySelector<SVGGElement>(".notehead") ?? note;
      notes.set(note.id, rel(head.getBoundingClientRect()));
    }
  }

  return { notes, staves, measureNumbers, noteMeasure, grand };
}

/** The note whose head is closest to a point, within `radius` pixels. */
export function nearestNote(layout: ScoreLayout, x: number, y: number, radius = 28): string | null {
  let best: string | null = null;
  let bestDist = radius * radius;
  for (const [id, b] of layout.notes) {
    const dx = x - (b.x + b.w / 2);
    const dy = y - (b.y + b.h / 2);
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

/** The measure whose staff is closest to a point (horizontally inside it, nearest vertically). */
export function measureAt(layout: ScoreLayout, x: number, y: number): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const [id, s] of layout.staves) {
    if (x < s.x || x > s.x + s.w) continue;
    const d = Math.abs(y - (s.y + s.h / 2));
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return bestDist <= 120 ? best : null;
}
