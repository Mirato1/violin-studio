/**
 * What a Standard MIDI File holds, read into the shape the notation writer needs: the notes of every
 * track, the tempo / time-signature / key-signature changes, and the parts the user can choose from.
 * Pure: no DOM, so it runs in the browser at import time and in Node for checks.
 */
import { MidiImportError } from "./errors";
import { parseMidi } from "./parser";

export const MAX_MIDI_BYTES = 2 * 1024 * 1024;
export const MAX_MIDI_NOTES = 20_000;

/** A sounding note, in MIDI ticks. */
export interface RawNote {
  pitch: number;
  start: number;
  end: number;
}

export interface TempoChange {
  tick: number;
  /** Quarter notes per minute. */
  bpm: number;
}

export interface TimeChange {
  tick: number;
  beats: number;
  beatType: number;
}

export interface KeyChange {
  tick: number;
  fifths: number;
  mode: "major" | "minor";
}

/**
 * Something the user can import from the file:
 * - "track": one track (or one channel of a track that mixes several);
 * - "hands": the two tracks of a keyboard piece, one staff each;
 * - "all": every channel of a single-track file together.
 */
export interface MidiChoice {
  id: string;
  kind: "track" | "hands" | "all";
  /** Track name from the file; empty when it has none (the interface then numbers it). */
  name: string;
  /** 1-based position among the file's note tracks, for an unnamed track. */
  number: number;
  noteCount: number;
  /** Lowest and highest MIDI pitch. */
  low: number;
  high: number;
  /** The notes of each staff, top staff first. Two staves make a piano part. */
  staves: RawNote[][];
  /** Key signatures written for this part (they differ between tracks for transposing instruments); may be empty. */
  keys: KeyChange[];
}

export interface MidiSource {
  /** Sequence / track name, or empty when the file has none worth showing. */
  title: string;
  ticksPerQuarter: number;
  tempos: TempoChange[];
  times: TimeChange[];
  /** Key found from the pitches of the whole file, used for a part that states none. */
  inferredKey: { fifths: number; mode: "major" | "minor" };
  /** Tick of the first note of the whole file: silence before it inside the first bar means an upbeat. */
  firstNoteTick: number;
  choices: MidiChoice[];
}

const DRUM_CHANNEL = 9;
const MIDDLE_C = 60;

interface Unit {
  keys: KeyChange[];
  name: string;
  instrument: string;
  program: number | null;
  notes: RawNote[];
}

function decodeText(data: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    text = Array.from(data, (byte) => String.fromCharCode(byte)).join("");
  }
  return text.replace(/\0/g, "").trim();
}

/** Names that notation programs write by default and say nothing about the music. */
const JUNK_NAME = /^(control track|conductor|tempo( track| map)?|master( track)?|untitled|unnamed|track ?\d*|midi( out)?|staff ?\d*|\\new .*|)$/i;

const cleanName = (name: string) => {
  const cleaned = name.replace(/[:\s]+$/, "").trim();
  return JUNK_NAME.test(cleaned) ? "" : cleaned;
};

const KEYBOARD = /piano|klavier|harpsichord|cembalo|clav|keyboard|organ|celesta/i;
const RIGHT_HAND = /\b(right|rh|r\.h\.|upper|treble|derecha|droite|rechte)\b/i;
const LEFT_HAND = /\b(left|lh|l\.h\.|lower|bass|izquierda|gauche|linke)\b/i;

const isKeyboard = (unit: Unit) =>
  KEYBOARD.test(unit.name) || KEYBOARD.test(unit.instrument) || (unit.program != null && unit.program < 8);

const meanPitch = (notes: RawNote[]) => notes.reduce((sum, n) => sum + n.pitch, 0) / Math.max(1, notes.length);

/** Share of the notes that start while another one is still sounding (or together with it). */
function polyphony(notes: RawNote[]): number {
  if (notes.length < 2) return 0;
  const sorted = [...notes].sort((a, b) => a.start - b.start);
  let overlapping = 0;
  let soundingUntil = -1;
  let previousStart = -1;
  for (const note of sorted) {
    const length = note.end - note.start;
    // A legato overlap of a sliver is still one line; a real second voice shares most of the note.
    if (note.start === previousStart || soundingUntil - note.start > length / 2) overlapping++;
    soundingUntil = Math.max(soundingUntil, note.end);
    previousStart = note.start;
  }
  return overlapping / notes.length;
}

/** A single track that reads as a keyboard piece: both hands' registers and more than one line. */
function looksLikePiano(notes: RawNote[]): boolean {
  let low = 127;
  let high = 0;
  for (const n of notes) {
    low = Math.min(low, n.pitch);
    high = Math.max(high, n.pitch);
  }
  return low <= 48 && high >= 65 && polyphony(notes) >= 0.15;
}

/** One track is one staff, unless it reads as a piano piece: then it is split at middle C. */
function stavesOf(notes: RawNote[]): RawNote[][] {
  if (!looksLikePiano(notes)) return [notes];
  const right = notes.filter((n) => n.pitch >= MIDDLE_C);
  const left = notes.filter((n) => n.pitch < MIDDLE_C);
  return right.length && left.length ? [right, left] : [notes];
}

function choice(
  id: string,
  kind: MidiChoice["kind"],
  name: string,
  number: number,
  staves: RawNote[][],
  keys: KeyChange[]
): MidiChoice {
  let low = 127;
  let high = 0;
  let noteCount = 0;
  for (const staff of staves) {
    for (const n of staff) {
      low = Math.min(low, n.pitch);
      high = Math.max(high, n.pitch);
      noteCount++;
    }
  }
  return { id, kind, name, number, noteCount, low, high, staves, keys };
}

// Krumhansl–Kessler key profiles: how strongly each degree belongs to a major / minor key.
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlation(a: number[], b: number[]): number {
  const meanA = a.reduce((s, x) => s + x, 0) / a.length;
  const meanB = b.reduce((s, x) => s + x, 0) / b.length;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - meanA) * (b[i] - meanB);
    denA += (a[i] - meanA) ** 2;
    denB += (b[i] - meanB) ** 2;
  }
  return denA && denB ? num / Math.sqrt(denA * denB) : 0;
}

/** Key signature (−5…6 fifths) of the major key on a pitch class. */
const majorFifths = (pitchClass: number) => {
  const fifths = (pitchClass * 7) % 12;
  return fifths > 6 ? fifths - 12 : fifths;
};

/** The major or minor key whose profile best matches how long each pitch class sounds. */
export function findKey(notes: Iterable<RawNote>): { fifths: number; mode: "major" | "minor" } {
  const weight = new Array<number>(12).fill(0);
  for (const n of notes) weight[n.pitch % 12] += Math.max(1, n.end - n.start);

  let best = { fifths: 0, mode: "major" as "major" | "minor", score: -Infinity };
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = weight.map((_, degree) => weight[(tonic + degree) % 12]);
    const major = correlation(rotated, MAJOR_PROFILE);
    const minor = correlation(rotated, MINOR_PROFILE);
    if (major > best.score) best = { fifths: majorFifths(tonic), mode: "major", score: major };
    if (minor > best.score) best = { fifths: majorFifths((tonic + 3) % 12), mode: "minor", score: minor };
  }
  return { fifths: best.fifths, mode: best.mode };
}

/** Read a .mid file. Throws a MidiImportError when it cannot become a score. */
export function readMidiFile(buffer: ArrayBuffer): MidiSource {
  if (buffer.byteLength === 0) throw new MidiImportError("empty");
  if (buffer.byteLength > MAX_MIDI_BYTES) throw new MidiImportError("tooLarge");

  const midi = parseMidi(buffer);
  const tempos: TempoChange[] = [];
  const times: TimeChange[] = [];
  /** Key signatures of tracks without notes: they hold for every part that has none of its own. */
  const sharedKeys: KeyChange[] = [];
  let title = "";

  // Each track's notes by channel; a track that mixes channels is offered channel by channel.
  const tracks: { name: string; instrument: string; channels: Map<number, Unit> }[] = [];

  midi.tracks.forEach((track, trackIndex) => {
    let tick = 0;
    let name = "";
    let instrument = "";
    const keys: KeyChange[] = [];
    const channels = new Map<number, Unit>();
    const programs = new Map<number, number>();
    const sounding = new Map<number, RawNote>();
    const unitOf = (channel: number) => {
      let unit = channels.get(channel);
      if (!unit) {
        unit = { keys, name: "", instrument: "", program: programs.get(channel) ?? null, notes: [] };
        channels.set(channel, unit);
      }
      return unit;
    };
    const release = (key: number, at: number) => {
      const note = sounding.get(key);
      if (!note) return;
      note.end = at;
      sounding.delete(key);
    };

    for (const event of track.events) {
      tick += event.deltaTime;
      if (event.type === "meta") {
        const d = event.data;
        if (event.metaType === 0x03 && !name) name = decodeText(d);
        else if (event.metaType === 0x04 && !instrument) instrument = decodeText(d);
        else if (event.metaType === 0x51 && d.length >= 3) {
          const microseconds = (d[0] << 16) | (d[1] << 8) | d[2];
          if (microseconds > 0) tempos.push({ tick, bpm: 60_000_000 / microseconds });
        } else if (event.metaType === 0x58 && d.length >= 2) {
          const beatType = 2 ** d[1];
          if (d[0] > 0 && beatType <= 32) times.push({ tick, beats: d[0], beatType });
        } else if (event.metaType === 0x59 && d.length >= 2) {
          const fifths = d[0] > 127 ? d[0] - 256 : d[0];
          if (Math.abs(fifths) <= 7) keys.push({ tick, fifths, mode: d[1] === 1 ? "minor" : "major" });
        }
      } else if (event.type === "programChange") {
        if (!programs.has(event.channel)) programs.set(event.channel, event.program);
      } else if (event.type === "noteOn" && event.channel !== DRUM_CHANNEL) {
        const key = event.channel * 128 + event.note;
        release(key, tick); // the same key struck again while it sounds
        const note = { pitch: event.note, start: tick, end: tick };
        sounding.set(key, note);
        unitOf(event.channel).notes.push(note);
      } else if (event.type === "noteOff") {
        release(event.channel * 128 + event.note, tick);
      }
    }
    for (const key of Array.from(sounding.keys())) release(key, tick); // never released: held to the end

    // The first track of a multi-track file (or the only track) names the piece.
    if (trackIndex === 0) title = cleanName(name);
    if (channels.size === 0) sharedKeys.push(...keys);
    tracks.push({ name: cleanName(name), instrument: cleanName(instrument), channels });
  });

  const units: Unit[] = [];
  let mixedTrack: Unit[] | null = null;
  for (const track of tracks) {
    const used = Array.from(track.channels.entries())
      .filter(([, unit]) => unit.notes.length > 0)
      .sort(([a], [b]) => a - b);
    const mixed = used.length > 1;
    const added = used.map(([channel, unit]) => ({
      ...unit,
      name: track.name && mixed ? `${track.name} · ${channel + 1}` : track.name || track.instrument,
      instrument: track.instrument,
    }));
    units.push(...added);
    if (mixed) mixedTrack = added;
  }
  if (units.length === 0) throw new MidiImportError("noNotes");

  const everyNote = units.flatMap((unit) => unit.notes);
  const choices: MidiChoice[] = [];

  // The two hands of a keyboard piece: named as such, or the only two tracks and both keyboards.
  const rights = units.filter((u) => RIGHT_HAND.test(u.name) && !LEFT_HAND.test(u.name));
  const lefts = units.filter((u) => LEFT_HAND.test(u.name) && !RIGHT_HAND.test(u.name));
  let hands: [Unit, Unit] | null = null;
  if (rights.length === 1 && lefts.length === 1) hands = [rights[0], lefts[0]];
  else if (units.length === 2 && units.every(isKeyboard)) {
    hands = meanPitch(units[0].notes) >= meanPitch(units[1].notes) ? [units[0], units[1]] : [units[1], units[0]];
  }
  sharedKeys.sort((a, b) => a.tick - b.tick);
  const keysOf = (unit: Unit) => (unit.keys.length ? unit.keys : sharedKeys);
  if (hands) choices.push(choice("hands", "hands", "", 0, [hands[0].notes, hands[1].notes], keysOf(hands[0])));

  // Every channel of a one-track file together: first when it reads as a piano piece, last otherwise.
  const together =
    mixedTrack && mixedTrack.length === units.length && !hands
      ? choice("all", "all", "", 0, stavesOf(everyNote), keysOf(units[0]))
      : null;
  if (together && together.staves.length === 2) choices.push(together);
  units.forEach((unit, i) => choices.push(choice(`track-${i}`, "track", unit.name, i + 1, stavesOf(unit.notes), keysOf(unit))));
  if (together && together.staves.length === 1) choices.push(together);

  tempos.sort((a, b) => a.tick - b.tick);
  times.sort((a, b) => a.tick - b.tick);

  return {
    title,
    ticksPerQuarter: midi.ticksPerBeat,
    tempos,
    times,
    inferredKey: findKey(everyNote),
    firstNoteTick: everyNote.reduce((first, n) => Math.min(first, n.start), Infinity),
    choices,
  };
}
