/**
 * Rhythm examples written compactly and turned into MusicXML on a single repeated pitch.
 *
 * Bars are separated by "|". Each figure is `<r?><duration><dot?><tie?>`:
 *   "q" quarter   "e." dotted eighth   "h~" half tied to the next note   "rq" quarter rest
 *   durations: w h q e s
 * `counts` has one syllable per figure, in the same order ("1 y 2 y | 1-2 3 4"); a lone "y" is the
 * off-beat syllable and is swapped for the reader's language ("&" in English).
 */

export interface RhythmExample {
  id: string;
  time: [beats: number, beatType: number];
  /** Metronome clicks per minute: quarter notes, or dotted quarters in x/8. */
  bpm: number;
  bars: string;
  counts?: string;
  /** Only the figures: no clef and no time signature, and the bar need not add up. */
  bare?: boolean;
}

export interface RhythmNote {
  /** Id of the engraved note in the SVG. */
  id: string;
  bar: number;
  /** Onset and length in sixteenths. */
  start: number;
  length: number;
  dur: string;
  dotted: boolean;
  rest: boolean;
  /** Tied to the next note. */
  tie: boolean;
  /** Continues the previous note: it is held, not played again. */
  tied: boolean;
  count: string;
}

export interface Rhythm {
  notes: RhythmNote[];
  /** Sixteenths per bar and per metronome click. */
  barLength: number;
  clickLength: number;
  bars: number;
  /** Seconds one sixteenth lasts. */
  unit: number;
}

const DIVISIONS = 4; // per quarter: a sixteenth is 1
const LENGTH: Record<string, number> = { w: 16, h: 8, q: 4, e: 2, s: 1 };
const TYPE: Record<string, string> = { w: "whole", h: "half", q: "quarter", e: "eighth", s: "16th" };
const FIGURE_RE = /^(r)?([whqes])(\.)?(~)?$/;

const split = (bars: string) =>
  bars
    .split("|")
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => b.split(/\s+/));

/** Id the engraved figure number `index` of an example gets in the SVG. */
export const rhythmNoteId = (exampleId: string, index: number) => `${exampleId}-n${index}`;

export function parseRhythm(example: RhythmExample): Rhythm {
  const [beats, beatType] = example.time;
  const barLength = (beats * 16) / beatType;
  // In x/8 the pulse is the dotted quarter (three eighths); otherwise the written beat.
  const clickLength = beatType === 8 ? 6 : 16 / beatType;
  const bars = split(example.bars);
  const counts = example.counts ? split(example.counts).flat() : [];

  const notes: RhythmNote[] = [];
  let start = 0;
  bars.forEach((figures, bar) => {
    for (const raw of figures) {
      const m = FIGURE_RE.exec(raw);
      if (!m) throw new Error(`Bad rhythm figure: ${raw}`);
      const length = LENGTH[m[2]] * (m[3] ? 1.5 : 1);
      const previous = notes[notes.length - 1];
      notes.push({
        id: rhythmNoteId(example.id, notes.length),
        bar,
        start,
        length,
        dur: m[2],
        dotted: !!m[3],
        rest: !!m[1],
        tie: !!m[4] && !m[1],
        tied: !m[1] && !!previous?.tie,
        count: counts[notes.length] ?? "",
      });
      start += length;
    }
  });
  if (example.counts && counts.length !== notes.length) throw new Error(`Counts do not match the figures: ${example.id}`);

  return { notes, barLength, clickLength, bars: bars.length, unit: 60 / example.bpm / clickLength };
}

/** What is actually heard: tied notes merged into one sound. Times in sixteenths. */
export function rhythmSounds(rhythm: Rhythm): { start: number; length: number }[] {
  const out: { start: number; length: number }[] = [];
  for (const note of rhythm.notes) {
    if (note.rest) continue;
    if (note.tied && out.length) out[out.length - 1].length += note.length;
    else out.push({ start: note.start, length: note.length });
  }
  return out;
}

/** Beam values per note index: eighths and sixteenths are joined within each pulse. */
function beams(notes: RhythmNote[], barStart: number, beatLength: number): Map<number, string[]> {
  const groups: number[][] = [];
  let group: number[] = [];
  let groupBeat = -1;
  notes.forEach((n, i) => {
    const beat = Math.floor((n.start - barStart) / beatLength);
    const beamable = !n.rest && LENGTH[n.dur] < LENGTH.q;
    if (!beamable || beat !== groupBeat) {
      if (group.length) groups.push(group);
      group = [];
    }
    if (beamable) {
      group.push(i);
      groupBeat = beat;
    }
  });
  if (group.length) groups.push(group);

  const out = new Map<number, string[]>();
  for (const g of groups) {
    if (g.length < 2) continue;
    g.forEach((idx, k) => {
      const values = [k === 0 ? "begin" : k === g.length - 1 ? "end" : "continue"];
      if (notes[idx].dur === "s") {
        const prev = k > 0 && notes[g[k - 1]].dur === "s";
        const next = k < g.length - 1 && notes[g[k + 1]].dur === "s";
        values.push(prev && next ? "continue" : next ? "begin" : prev ? "end" : k === 0 ? "forward hook" : "backward hook");
      }
      out.set(idx, values);
    });
  }
  return out;
}

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The count as it is said in the reader's language: "y" becomes `and`. */
export const sayCount = (count: string, and: string) => (count === "y" ? and : count);

/** MusicXML for an example: every figure on B4 (the middle line), counts as lyrics underneath. */
export function rhythmToMusicXml(example: RhythmExample, and = "y"): string {
  const rhythm = parseRhythm(example);
  const [beats, beatType] = example.time;
  const hidden = example.bare ? ' print-object="no"' : "";

  const measures = Array.from({ length: rhythm.bars }, (_, bar) => {
    const notes = rhythm.notes.filter((n) => n.bar === bar);
    const beamMap = beams(notes, notes[0]?.start ?? 0, rhythm.clickLength);
    const parts: string[] = [];

    if (bar === 0) {
      parts.push(
        `<attributes><divisions>${DIVISIONS}</divisions><key${hidden}><fifths>0</fifths></key>` +
          `<time${hidden}><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>` +
          `<clef${hidden}><sign>G</sign><line>2</line></clef></attributes>`
      );
    }

    notes.forEach((n, i) => {
      const type = `<type>${TYPE[n.dur]}</type>${n.dotted ? "<dot/>" : ""}`;
      if (n.rest) {
        parts.push(`<note id="${n.id}"><rest/><duration>${n.length}</duration>${type}</note>`);
        return;
      }
      const ties = [n.tied ? "stop" : null, n.tie ? "start" : null].filter(Boolean) as string[];
      const beam = (beamMap.get(i) ?? []).map((v, level) => `<beam number="${level + 1}">${v}</beam>`).join("");
      const notations = ties.length ? `<notations>${ties.map((x) => `<tied type="${x}"/>`).join("")}</notations>` : "";
      const lyric = n.count
        ? `<lyric number="1"><syllabic>single</syllabic><text>${escapeXml(sayCount(n.count, and))}</text></lyric>`
        : "";
      parts.push(
        `<note id="${n.id}"><pitch><step>B</step><octave>4</octave></pitch><duration>${n.length}</duration>` +
          `${ties.map((x) => `<tie type="${x}"/>`).join("")}${type}<stem>up</stem>${beam}${notations}${lyric}</note>`
      );
    });

    if (bar === rhythm.bars - 1 && !example.bare) parts.push(`<barline location="right"><bar-style>light-heavy</bar-style></barline>`);
    return `<measure number="${bar + 1}">${parts.join("")}</measure>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Rhythm</part-name></score-part></part-list>
  <part id="P1">${measures.join("")}</part>
</score-partwise>`;
}
