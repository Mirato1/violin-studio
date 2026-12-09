/**
 * MIDI → MusicXML. A MIDI file holds when keys go down and up, not notation, so the rhythm is rebuilt:
 *
 * 1. Bars come from the time signatures (4/4 when there are none); silence before the first note of
 *    the file inside the first bar, or a short first time signature, makes that bar an upbeat.
 * 2. Onsets and endings snap to a grid: sixteenths, or thirty-seconds when the part uses them. A beat
 *    (or half a beat) whose onsets sit cleanly on thirds becomes a triplet.
 * 3. Each staff is one voice: notes that start together are a chord, a note ends where the next one
 *    starts, and notes too quick for the grid become grace notes of the note they run into.
 * 4. Lengths are cut at barlines and written as plain or dotted values tied on the beats, gaps become
 *    rests, eighths and shorter are beamed by beat, and pitches are spelled after the key signature.
 *
 * Pure (no DOM): it runs in the browser at import time and in Node for checks.
 */
import { MidiImportError } from "./errors";
import { MAX_MIDI_NOTES, type KeyChange, type MidiChoice, type MidiSource, type RawNote } from "./source";

/** Divisions per quarter: a 32nd is 3, a triplet sixteenth 4, a sixteenth 6, a triplet eighth 8. */
export const MIDI_DIVISIONS = 24;
const QUARTER = MIDI_DIVISIONS;
const EIGHTH = QUARTER / 2;
const MAX_BARS = 4000;
/** How far (in divisions) an onset may sit from a grid point and still count as being on it. */
const NEAR = 0.5;

export interface MidiConversion {
  musicxml: string;
  bars: number;
  /** Notes written, without grace notes and without the tied continuations of a note. */
  notes: number;
  graces: number;
  /** Beats (or half beats) written as triplets. */
  triplets: number;
  /** Two staves: the workspace treats the score as piano. */
  piano: boolean;
}

export interface MidiToMusicXmlOptions {
  title: string;
  /** Name of the part; the track name when omitted. */
  partName?: string;
}

interface Bar {
  start: number;
  length: number;
  /** Where the bar would start if it were complete: beats are counted from here (differs for an upbeat). */
  origin: number;
  beats: number;
  beatType: number;
  /** Length of a beat (a dotted quarter in 6/8). */
  beat: number;
  /** Span that eighths and shorter are beamed across. */
  beam: number;
  implicit: boolean;
  fifths: number;
  mode: "major" | "minor";
}

interface Grid {
  bars: Bar[];
  /** Starts of the quarters written as eighth triplets, and of the eighths written as sixteenth triplets. */
  tripletQuarters: Set<number>;
  tripletEighths: Set<number>;
  /** 6 (sixteenths) or 3 (thirty-seconds). */
  step: number;
}

/** What one staff plays at one moment: a note or chord, with the grace notes that lead into it. */
interface StaffEvent {
  on: number;
  off: number;
  pitches: number[];
  graces: number[][];
}

interface Piece {
  start: number;
  dur: number;
  type: string;
  dots: number;
  triplet: { start: boolean; stop: boolean } | null;
  event: StaffEvent | null;
  tieIn: boolean;
  tieOut: boolean;
  measureRest: boolean;
  beams: string[];
}

const beatOf = (beats: number, beatType: number) => {
  const unit = (QUARTER * 4) / beatType;
  // Compound metres (6/8, 9/8, 12/8, 3/8) count in groups of three.
  return beatType >= 8 && beats % 3 === 0 ? unit * 3 : unit;
};

function barAt(bars: Bar[], unit: number): Bar {
  let lo = 0;
  let hi = bars.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (bars[mid].start <= unit) lo = mid;
    else hi = mid - 1;
  }
  return bars[lo];
}

/** Lay the barlines from the time signatures, up to `end`, and give every bar its key. */
function buildBars(source: MidiSource, keys: KeyChange[], end: number, toUnits: (tick: number) => number): Bar[] {
  const times = [{ unit: 0, beats: 4, beatType: 4 }];
  for (const t of source.times) {
    const unit = Math.round(toUnits(t.tick) / 3) * 3;
    if (unit <= times[times.length - 1].unit) times[times.length - 1] = { ...t, unit: times[times.length - 1].unit };
    else times.push({ ...t, unit });
  }

  const keyAt = (unit: number) => {
    let found = keys[0];
    for (const k of keys) if (toUnits(k.tick) <= unit) found = k;
    return found;
  };

  const bars: Bar[] = [];
  let start = 0;
  let i = 0;
  let cutFirst = false;
  while (start < end || bars.length === 0) {
    while (i + 1 < times.length && times[i + 1].unit <= start) i++;
    const { beats, beatType } = times[i];
    const full = (beats * QUARTER * 4) / beatType;
    let stop = start + full;
    // A time signature that arrives mid-bar cuts the bar short.
    const cut = i + 1 < times.length && times[i + 1].unit < stop;
    if (cut) stop = times[i + 1].unit;
    if (bars.length === 0) cutFirst = cut;
    const beat = beatOf(beats, beatType);
    bars.push({
      start,
      length: stop - start,
      origin: start,
      beats,
      beatType,
      beat,
      beam: beat % (EIGHTH * 3) === 0 && beat < QUARTER * 2 ? beat : QUARTER,
      implicit: cut,
      fifths: 0,
      mode: "major",
    });
    start = stop;
    if (bars.length > MAX_BARS) throw new MidiImportError("tooLarge");
  }

  // An upbeat written as a short first time signature (1/4, then 4/4): show it as a partial bar of the real metre.
  const [first, second] = bars;
  const changes = second && (cutFirst || second.beats !== first.beats || second.beatType !== first.beatType);
  const secondFull = second ? (second.beats * QUARTER * 4) / second.beatType : 0;
  if (changes && first.length < secondFull) {
    bars[0] = { ...second, start: first.start, length: first.length, origin: first.start + first.length - secondFull, implicit: true };
  } else {
    // An upbeat written as silence: the whole file waits at least a beat, and less than a bar, before its first note.
    const firstNote = toUnits(source.firstNoteTick);
    const skip = Math.floor((firstNote + NEAR) / first.beat) * first.beat;
    if (skip > 0 && skip < first.length) {
      bars[0] = { ...first, start: skip, length: first.length - skip, implicit: true };
    }
  }

  for (const bar of bars) {
    const key = keyAt(bar.start + bar.length / 2);
    bar.fifths = key.fifths;
    bar.mode = key.mode;
  }
  return bars;
}

/** Do these onsets sit on thirds of the window that starts at `base`, better than on the straight grid? */
function fitsTriplet(onsets: number[], base: number, step: number, tolerance: number): boolean {
  let onThird = false;
  let error = 0;
  let straightError = 0;
  for (const unit of onsets) {
    const offset = unit - base;
    const k = Math.round(offset / step);
    const distance = Math.abs(offset - k * step);
    if (distance > tolerance) return false;
    if (k % 3 !== 0) onThird = true;
    error += distance;
    straightError += Math.abs(offset - Math.round(offset / 3) * 3);
  }
  return onThird && error < straightError;
}

/** Decide, for one staff, which beats are triplets and whether the straight grid needs thirty-seconds. */
function buildGrid(bars: Bar[], onsets: number[]): Grid {
  const tripletQuarters = new Set<number>();
  const tripletEighths = new Set<number>();

  // Onsets by the eighth they fall in (counted from the bar's origin).
  const byEighth = new Map<number, number[]>();
  const eighthOf = (unit: number) => {
    const bar = barAt(bars, unit + NEAR);
    return bar.origin + Math.floor((unit + NEAR - bar.origin) / EIGHTH) * EIGHTH;
  };
  for (const unit of onsets) {
    const key = eighthOf(unit);
    const list = byEighth.get(key);
    if (list) list.push(unit);
    else byEighth.set(key, [unit]);
  }

  const seen = new Set<number>();
  for (const eighth of byEighth.keys()) {
    const bar = barAt(bars, eighth);
    if (bar.beat % EIGHTH !== 0) continue;
    const barEnd = bar.start + bar.length;
    const quarter = bar.origin + Math.floor((eighth - bar.origin) / QUARTER) * QUARTER;
    if (seen.has(quarter)) continue;
    seen.add(quarter);

    const halves = [quarter, quarter + EIGHTH];
    if (bar.beat % QUARTER === 0 && quarter >= bar.start && quarter + QUARTER <= barEnd) {
      const inQuarter = halves.flatMap((h) => byEighth.get(h) ?? []);
      if (fitsTriplet(inQuarter, quarter, QUARTER / 3, 1)) {
        tripletQuarters.add(quarter);
        continue;
      }
    }
    for (const half of halves) {
      const inHalf = byEighth.get(half);
      if (!inHalf || half < bar.start || half + EIGHTH > barEnd) continue;
      if (fitsTriplet(inHalf, half, EIGHTH / 3, 0.67)) tripletEighths.add(half);
    }
  }

  // Thirty-seconds: an onset sits exactly between two sixteenths (a file written by a notation program),
  // or enough of them sit near there (a played one), outside the triplets.
  let between = 0;
  let exact = 0;
  for (const unit of onsets) {
    const bar = barAt(bars, unit + NEAR);
    const eighth = eighthOf(unit);
    const quarter = bar.origin + Math.floor((eighth - bar.origin) / QUARTER) * QUARTER;
    if (tripletEighths.has(eighth) || tripletQuarters.has(quarter)) continue;
    const r = (((unit - bar.origin) % 6) + 6) % 6;
    if (r >= 2 && r <= 4) between++;
    if (Math.abs(r - 3) < 0.05) exact++;
  }
  const odd = bars.some((bar) => bar.length % 6 !== 0 || (bar.start - bar.origin) % 6 !== 0);
  const step = odd || exact > 0 || between >= Math.max(2, onsets.length * 0.01) ? 3 : 6;

  return { bars, tripletQuarters, tripletEighths, step };
}

/** The triplet window (start and size) a position lies in, if any. */
function tripletWindow(grid: Grid, bar: Bar, unit: number): { start: number; size: number } | null {
  const rel = unit - bar.origin;
  const quarter = bar.origin + Math.floor(rel / QUARTER) * QUARTER;
  if (grid.tripletQuarters.has(quarter)) return { start: quarter, size: QUARTER };
  const eighth = bar.origin + Math.floor(rel / EIGHTH) * EIGHTH;
  if (grid.tripletEighths.has(eighth)) return { start: eighth, size: EIGHTH };
  return null;
}

function snap(grid: Grid, unit: number): number {
  const bar = barAt(grid.bars, unit);
  const window = tripletWindow(grid, bar, unit);
  const snapped = window
    ? window.start + Math.round((unit - window.start) / (window.size / 3)) * (window.size / 3)
    : bar.origin + Math.round((unit - bar.origin) / grid.step) * grid.step;
  return Math.min(Math.max(snapped, bar.start), bar.start + bar.length);
}

/** One voice for a staff: chords from notes that start together, grace notes from those the grid cannot hold. */
function staffEvents(notes: RawNote[], grid: Grid, toUnits: (tick: number) => number): StaffEvent[] {
  const quantised = notes
    .map((n) => {
      const rawOn = toUnits(n.start);
      const rawOff = toUnits(n.end);
      const on = snap(grid, rawOn);
      let off = snap(grid, rawOff);
      if (off <= on) {
        const bar = barAt(grid.bars, on);
        const window = tripletWindow(grid, bar, on);
        off = on + (window ? window.size / 3 : grid.step);
      }
      return { pitch: n.pitch, on, off, rawOn, rawOff };
    })
    .sort((a, b) => a.on - b.on || a.rawOn - b.rawOn || a.pitch - b.pitch);

  const events: (StaffEvent & { exact: boolean })[] = [];
  for (let i = 0; i < quantised.length; ) {
    let j = i;
    while (j < quantised.length && quantised[j].on === quantised[i].on) j++;
    const group = quantised.slice(i, j);
    i = j;

    // Notes struck one after another that land on the same grid point: the earlier ones are grace notes,
    // unless they are still held when the last ones start (a rolled chord).
    const clusters: (typeof group)[] = [];
    for (const note of group) {
      const last = clusters[clusters.length - 1];
      if (last && note.rawOn - last[0].rawOn <= NEAR) last.push(note);
      else clusters.push([note]);
    }
    const main = clusters.pop()!;
    const graces: number[][] = [];
    clusters.forEach((cluster, c) => {
      const nextOn = (clusters[c + 1] ?? main)[0].rawOn;
      if (cluster.every((note) => note.rawOff <= nextOn + NEAR)) graces.push(cluster.map((note) => note.pitch));
      else main.push(...cluster);
    });

    const unique = (pitches: number[]) => Array.from(new Set(pitches)).sort((a, b) => a - b);
    const longest = main.reduce((a, b) => (b.off > a.off ? b : a));
    events.push({
      on: main[0].on,
      off: longest.off,
      pitches: unique(main.map((note) => note.pitch)),
      graces: graces.map(unique),
      exact: Math.abs(longest.rawOff - longest.off) < 0.05,
    });
  }

  events.forEach((event, i) => {
    const next = events[i + 1];
    if (!next) return;
    if (event.off > next.on) event.off = next.on;
    // A note played a little short of the next one is a full-length note, not a note and a tiny rest.
    const gap = next.on - event.off;
    if (!event.exact && gap > 0 && gap <= 6 && gap * 4 <= next.on - event.on) event.off = next.on;
  });
  return events;
}

/** Plain and dotted values, longest first: [length, type, dots, length of the undotted value]. */
const VALUES: [number, string, number, number][] = [
  [96, "whole", 0, 96],
  [72, "half", 1, 48],
  [48, "half", 0, 48],
  [36, "quarter", 1, 24],
  [24, "quarter", 0, 24],
  [18, "eighth", 1, 12],
  [12, "eighth", 0, 12],
  [9, "16th", 1, 6],
  [6, "16th", 0, 6],
  [3, "32nd", 0, 3],
];
const BEAM_LEVELS: Record<string, number> = { eighth: 1, "16th": 2, "32nd": 3 };

/**
 * The longest value that may be written at `unit` without hiding a beat: whole beats from a beat,
 * a value that sits on its own grid inside the beat (or from the beat across it, like a dotted quarter),
 * or one that runs exactly to the end of the beat.
 */
function longestValue(bar: Bar, unit: number, remaining: number): [number, string, number] {
  const inBeat = (((unit - bar.origin) % bar.beat) + bar.beat) % bar.beat;
  for (const [length, type, dots, base] of VALUES) {
    if (length > remaining) continue;
    const wholeBeats = inBeat === 0 && length % bar.beat === 0;
    const onOwnGrid = base <= bar.beat && inBeat % base === 0 && (inBeat === 0 || inBeat + length <= bar.beat);
    const toBeatEnd = inBeat !== 0 && inBeat + length === bar.beat;
    if (wholeBeats || onOwnGrid || toBeatEnd) return [length, type, dots];
  }
  return [remaining, "32nd", 0]; // off every grid: cannot happen with snapped positions
}

/** Cut a staff's events at the barlines and write every stretch as notes, ties and rests. */
function layoutStaff(events: StaffEvent[], grid: Grid): { bars: Piece[][]; triplets: number } {
  let triplets = 0;
  let e = 0;

  const bars = grid.bars.map((bar) => {
    const pieces: Piece[] = [];
    const barEnd = bar.start + bar.length;
    const push = (start: number, dur: number, type: string, dots: number, event: StaffEvent | null, triplet: Piece["triplet"] = null) =>
      pieces.push({
        start,
        dur,
        type,
        dots,
        triplet,
        event,
        tieIn: !!event && start > event.on,
        tieOut: !!event && start + dur < event.off,
        measureRest: false,
        beams: [],
      });

    const write = (from: number, to: number, event: StaffEvent | null) => {
      let p = from;
      while (p < to) {
        const window = tripletWindow(grid, bar, p);
        if (window) {
          const third = window.size / 3;
          const end = Math.min(to, window.start + window.size);
          const thirds = Math.max(1, Math.round((end - p) / third));
          const one = window.size === QUARTER ? "eighth" : "16th";
          const two = window.size === QUARTER ? "quarter" : "eighth";
          if (thirds >= 3) push(p, end - p, window.size === QUARTER ? "quarter" : "eighth", 0, event);
          else {
            if (p === window.start) triplets++;
            push(p, end - p, thirds === 2 ? two : one, 0, event, { start: p === window.start, stop: end === window.start + window.size });
          }
          p = end;
          continue;
        }
        // Plain values up to the next triplet window (they start on eighths).
        let runEnd = to;
        for (let x = bar.origin + (Math.floor((p - bar.origin) / EIGHTH) + 1) * EIGHTH; x < to; x += EIGHTH) {
          if (grid.tripletEighths.has(x) || grid.tripletQuarters.has(x)) {
            runEnd = x;
            break;
          }
        }
        while (p < runEnd) {
          const [length, type, dots] = longestValue(bar, p, runEnd - p);
          push(p, length, type, dots, event);
          p += length;
        }
      }
    };

    let p = bar.start;
    while (p < barEnd) {
      while (e < events.length && events[e].off <= p) e++;
      const event = events[e];
      const sounding = event && event.on <= p ? event : null;
      const end = Math.min(barEnd, sounding ? sounding.off : (event?.on ?? Infinity));
      if (!sounding && p === bar.start && end === barEnd) {
        pieces.push({ start: p, dur: bar.length, type: "", dots: 0, triplet: null, event: null, tieIn: false, tieOut: false, measureRest: true, beams: [] });
      } else write(p, end, sounding);
      p = end;
    }

    // Beams: runs of notes shorter than a quarter inside one beat.
    for (let i = 0; i < pieces.length; ) {
      const beamable = (piece: Piece) => !!piece.event && (BEAM_LEVELS[piece.type] ?? 0) > 0;
      const span = (piece: Piece) => Math.floor((piece.start - bar.origin) / bar.beam);
      let j = i;
      if (beamable(pieces[i])) while (j + 1 < pieces.length && beamable(pieces[j + 1]) && span(pieces[j + 1]) === span(pieces[i])) j++;
      if (j > i) {
        const run = pieces.slice(i, j + 1);
        const levels = run.map((piece) => BEAM_LEVELS[piece.type]);
        run.forEach((piece, k) => {
          for (let level = 1; level <= levels[k]; level++) {
            const before = k > 0 && levels[k - 1] >= level;
            const after = k < run.length - 1 && levels[k + 1] >= level;
            piece.beams.push(before && after ? "continue" : after ? "begin" : before ? "end" : k === 0 ? "forward hook" : "backward hook");
          }
        });
      }
      i = j + 1;
    }
    return pieces;
  });

  return { bars, triplets };
}

const LINE_OF_FIFTHS = "FCGDAEB";
const ACCIDENTAL: Record<number, string> = { [-2]: "flat-flat", [-1]: "flat", 0: "natural", 1: "sharp", 2: "double-sharp" };
const SHARP_ORDER = "FCGDAEB";

function keyAlterations(fifths: number): Record<string, number> {
  const out: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  for (let i = 0; i < Math.abs(fifths); i++) {
    if (fifths > 0) out[SHARP_ORDER[i]] = 1;
    else out[SHARP_ORDER[6 - i]] = -1;
  }
  return out;
}

/**
 * Spell a MIDI pitch for a key: the twelve pitch classes are read as the twelve neighbours of the key on the
 * line of fifths, from the lowered third to the raised fifth in major (E♭…G♯ in C) and one further up in minor
 * (so A minor has its G♯ and D♯).
 */
export function spellPitch(midi: number, fifths: number, mode: "major" | "minor"): { step: string; alter: number; octave: number } {
  const lowest = fifths + (mode === "minor" ? -2 : -3);
  let position = (midi * 7) % 12; // C = 0, G = 1, … on the line of fifths
  while (position < lowest) position += 12;
  while (position > lowest + 11) position -= 12;
  const step = LINE_OF_FIFTHS[(((position + 1) % 7) + 7) % 7];
  const alter = Math.floor((position + 1) / 7);
  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const metronome = (bpm: number, staves: number) =>
  `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(bpm)}</per-minute></metronome></direction-type>` +
  `${staves > 1 ? "<staff>1</staff>" : ""}<sound tempo="${Number(bpm.toFixed(2))}"/></direction>`;

interface TempoMark {
  unit: number;
  xml: string;
}

/** Tempo of the opening and the changes after it, as MusicXML by bar. Only clear changes are printed; the rest just sound. */
function tempoMarks(source: MidiSource, bars: Bar[], staves: number, toUnits: (tick: number) => number) {
  const opening = bars[0].start;
  let initial = 120;
  const later: { unit: number; bpm: number }[] = [];
  for (const tempo of source.tempos) {
    const unit = Math.round(toUnits(tempo.tick) / 3) * 3;
    if (unit <= opening) initial = tempo.bpm;
    else if (later.length && later[later.length - 1].unit === unit) later[later.length - 1].bpm = tempo.bpm;
    else later.push({ unit, bpm: tempo.bpm });
  }

  const byBar = new Map<Bar, TempoMark[]>();
  const end = bars[bars.length - 1].start + bars[bars.length - 1].length;
  let printed = initial;
  let current = initial;
  for (const { unit, bpm } of later) {
    if (unit >= end || Math.abs(bpm - current) < 0.01) continue;
    current = bpm;
    const visible = Math.abs(bpm - printed) / printed >= 0.1;
    if (visible) printed = bpm;
    const bar = barAt(bars, unit);
    const list = byBar.get(bar) ?? [];
    list.push({ unit, xml: visible ? metronome(bpm, staves) : `<sound tempo="${Number(bpm.toFixed(2))}"/>` });
    byBar.set(bar, list);
  }
  return { initial, byBar };
}

/** Convert one part of a MIDI file (see `readMidiFile`) into a MusicXML score. */
export function midiToMusicXml(source: MidiSource, choice: MidiChoice, options: MidiToMusicXmlOptions): MidiConversion {
  if (choice.noteCount === 0) throw new MidiImportError("noNotes");
  if (choice.noteCount > MAX_MIDI_NOTES) throw new MidiImportError("tooManyNotes");

  const toUnits = (tick: number) => (tick * MIDI_DIVISIONS) / source.ticksPerQuarter;
  const staves = choice.staves.filter((staff) => staff.length > 0);
  const piano = staves.length > 1;

  // A lone "C major" is what most programs write when nobody set a key: trust the notes instead when they clearly disagree.
  const stated = choice.keys;
  const unset = stated.length === 0 || (stated.length === 1 && stated[0].fifths === 0 && Math.abs(source.inferredKey.fifths) >= 2);
  const keys: KeyChange[] = unset ? [{ tick: 0, ...source.inferredKey }] : stated;

  let rawEnd = 0;
  for (const staff of staves) for (const n of staff) rawEnd = Math.max(rawEnd, toUnits(n.end));
  // One spare bar, so that an ending that rounds up still has a bar to land in.
  const allBars = buildBars(source, keys, rawEnd + QUARTER * 4, toUnits);

  const laid = staves.map((notes) => {
    const grid = buildGrid(allBars, notes.map((n) => toUnits(n.start)));
    return { grid, events: staffEvents(notes, grid, toUnits) };
  });
  const end = Math.max(...laid.map(({ events }) => events[events.length - 1].off));
  const bars = allBars.filter((bar, i) => i === 0 || bar.start < end);
  const layouts = laid.map(({ grid, events }) => layoutStaff(events, { ...grid, bars }));

  const tempo = tempoMarks(source, bars, staves.length, toUnits);
  const pickup = bars[0].implicit && bars.length > 1;
  let notes = 0;
  let graces = 0;

  const measures = bars.map((bar, b) => {
    const out: string[] = [];
    const previous = bars[b - 1];
    const newKey = !previous || previous.fifths !== bar.fifths || previous.mode !== bar.mode;
    const newTime = !previous || previous.beats !== bar.beats || previous.beatType !== bar.beatType;
    if (newKey || newTime) {
      out.push(
        "<attributes>" +
          (b === 0 ? `<divisions>${MIDI_DIVISIONS}</divisions>` : "") +
          (newKey ? `<key><fifths>${bar.fifths}</fifths><mode>${bar.mode}</mode></key>` : "") +
          (newTime ? `<time><beats>${bar.beats}</beats><beat-type>${bar.beatType}</beat-type></time>` : "") +
          (b === 0 ? clefs(staves) : "") +
          "</attributes>"
      );
    }
    if (b === 0) out.push(metronome(tempo.initial, staves.length));

    const keyAlter = keyAlterations(bar.fifths);
    layouts.forEach((layout, s) => {
      const staff = s + 1;
      const place = `<voice>${staff}</voice>`;
      const onStaff = piano ? `<staff>${staff}</staff>` : "";
      const marks = s === 0 ? [...(tempo.byBar.get(bar) ?? [])] : [];
      const inBar = new Map<string, number>();
      if (s > 0) out.push(`<backup><duration>${bar.length}</duration></backup>`);

      const pitchXml = (midi: number, tieIn: boolean) => {
        const { step, alter, octave } = spellPitch(midi, bar.fifths, bar.mode);
        const key = `${step}${octave}`;
        // A note tied over keeps its accidental without writing it again.
        const show = !tieIn && alter !== (inBar.get(key) ?? keyAlter[step]);
        if (!tieIn) inBar.set(key, alter);
        return {
          pitch: `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch>`,
          accidental: show ? `<accidental>${ACCIDENTAL[alter]}</accidental>` : "",
        };
      };

      for (const piece of layout.bars[b]) {
        while (marks.length && marks[0].unit <= piece.start) out.push(marks.shift()!.xml);
        if (piece.measureRest) {
          out.push(`<note><rest measure="yes"/><duration>${piece.dur}</duration>${place}${onStaff}</note>`);
          continue;
        }
        const value =
          `<type>${piece.type}</type>${"<dot/>".repeat(piece.dots)}`;
        const tuplet = piece.triplet ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>" : "";
        const tupletMark =
          (piece.triplet?.start ? '<tuplet type="start" bracket="yes"/>' : "") + (piece.triplet?.stop ? '<tuplet type="stop"/>' : "");
        if (!piece.event) {
          out.push(
            `<note><rest/><duration>${piece.dur}</duration>${place}${value}${tuplet}${onStaff}` +
              `${tupletMark ? `<notations>${tupletMark}</notations>` : ""}</note>`
          );
          continue;
        }

        if (!piece.tieIn) {
          notes += piece.event.pitches.length;
          const many = piece.event.graces.length > 1;
          for (const grace of piece.event.graces) {
            grace.forEach((midi, k) => {
              const { pitch, accidental } = pitchXml(midi, false);
              graces++;
              out.push(
                `<note><grace${many ? "" : ' slash="yes"'}/>${k > 0 ? "<chord/>" : ""}${pitch}${place}` +
                  `<type>${many ? "16th" : "eighth"}</type>${accidental}${onStaff}</note>`
              );
            });
          }
        }
        const ties = [piece.tieIn ? "stop" : null, piece.tieOut ? "start" : null].filter(Boolean) as string[];
        const beams = piece.beams.map((state, level) => `<beam number="${level + 1}">${state}</beam>`).join("");
        piece.event.pitches.forEach((midi, k) => {
          const { pitch, accidental } = pitchXml(midi, piece.tieIn);
          const notations = ties.map((type) => `<tied type="${type}"/>`).join("") + (k === 0 ? tupletMark : "");
          out.push(
            `<note>${k > 0 ? "<chord/>" : ""}${pitch}<duration>${piece.dur}</duration>` +
              `${ties.map((type) => `<tie type="${type}"/>`).join("")}${place}${value}${accidental}${tuplet}${onStaff}` +
              `${k === 0 ? beams : ""}${notations ? `<notations>${notations}</notations>` : ""}</note>`
          );
        });
      }
      for (const mark of marks) out.push(mark.xml);
    });

    if (b === bars.length - 1) out.push(`<barline location="right"><bar-style>light-heavy</bar-style></barline>`);
    const number = pickup ? b : b + 1;
    return `<measure number="${number}"${bar.implicit ? ' implicit="yes"' : ""}>${out.join("")}</measure>`;
  });

  const partName = options.partName ?? choice.name;
  const musicxml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>${escapeXml(options.title)}</work-title></work>
  <identification><encoding><software>Violin Studio (MIDI import)</software></encoding></identification>
  <part-list><score-part id="P1"><part-name print-object="no">${escapeXml(partName)}</part-name></score-part></part-list>
  <part id="P1">${measures.join("\n")}</part>
</score-partwise>`;

  return { musicxml, bars: bars.length, notes, graces, triplets: layouts.reduce((sum, l) => sum + l.triplets, 0), piano };
}

/** Treble and bass for two staves; for one, the clef its register asks for. */
function clefs(staves: RawNote[][]): string {
  if (staves.length > 1) {
    return `<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>`;
  }
  const mean = staves[0].reduce((sum, n) => sum + n.pitch, 0) / staves[0].length;
  return mean < 53 ? `<clef><sign>F</sign><line>4</line></clef>` : `<clef><sign>G</sign><line>2</line></clef>`;
}
