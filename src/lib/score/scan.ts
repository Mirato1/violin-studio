/**
 * "Before you play": what to look at in a score before the first note.
 *
 * Pure analysis of a single-part MusicXML string, with no DOM, so it also runs in Node.
 * It returns data only; the sentences are written by the component.
 */
import { keyAlterations, keySignatureLetters } from "@/lib/score/melody";
import { HAND_KEYS, OPEN_STRINGS, stringShape } from "@/lib/violin/handShape";

export interface ScanPitch {
  step: string;
  alter: number;
  octave: number;
  midi: number;
}

export interface ScanHandString {
  /** 0–3 for G, D, A, E. */
  string: number;
  /** Pairs of neighbouring fingers a half step apart; [0, 1] is a low first finger. */
  close: [number, number][];
}

export interface ScanRepeat {
  /** Bar numbers as printed, inclusive. */
  from: [string, string];
  to: [string, string];
  bars: number;
}

export interface ScanAccidental {
  step: string;
  alter: number;
  /** Bar numbers where it appears, in order, without duplicates. */
  bars: string[];
  count: number;
}

export interface ScoreScan {
  bars: number;
  clef: { sign: string; line: number | null } | null;
  key: {
    fifths: number;
    mode: "major" | "minor" | null;
    /** Letters altered by the signature, in the order they are written. */
    altered: string[];
    /** First-position hand shape on the strings the piece uses, when the signature is one of HAND_KEYS. */
    hand: ScanHandString[] | null;
    /** The key signature changes later in the piece. */
    changes: boolean;
  } | null;
  time: {
    beats: number;
    beatType: number;
    /** 6/8, 9/8, 12/8: felt in dotted beats. */
    compound: boolean;
    /** Beats felt per bar (2 in 6/8). */
    pulses: number;
    /** Length of the pickup bar in units of the beat type (1 = one quarter in x/4), or null. */
    pickup: number | null;
    changes: boolean;
  } | null;
  tempo: {
    /** Written tempo in quarter notes per minute, or null. */
    written: number | null;
    /** A tempo for a first reading: about two thirds of the written one, a multiple of 4. */
    firstReading: number;
  };
  repeats: ScanRepeat[];
  accidentals: ScanAccidental[];
  range: {
    low: ScanPitch;
    high: ScanPitch;
    /** Nothing above B5, the top of first position. */
    firstPosition: boolean;
    /** Strings used when played in first position (0–3 for G, D, A, E). */
    strings: number[];
  } | null;
  leap: { semitones: number; from: ScanPitch; to: ScanPitch; bar: string } | null;
}

const STEP_TO_SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Top of first position: 4th finger on the E string. */
const FIRST_POSITION_TOP = 83;
const FIRST_READING_RATIO = 0.675;
const DEFAULT_FIRST_READING = 60;

const text = (xml: string, tag: string): string | null => {
  const m = new RegExp(`<${tag}\\b[^>]*>([^<]*)</${tag}>`).exec(xml);
  return m ? m[1].trim() : null;
};
const num = (xml: string, tag: string): number | null => {
  const t = text(xml, tag);
  const n = t == null || t === "" ? NaN : Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Quarter notes per beat unit of a metronome mark. */
const BEAT_UNIT_QUARTERS: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25 };

function tempoOf(xml: string): number | null {
  const sound = /<sound\b[^>]*\btempo="([\d.]+)"/.exec(xml);
  if (sound && Number(sound[1]) > 0) return Number(sound[1]);
  const metronome = /<metronome\b[^>]*>([\s\S]*?)<\/metronome>/.exec(xml);
  if (!metronome) return null;
  const perMinute = Number((text(metronome[1], "per-minute") ?? "").replace(/[^\d.]/g, ""));
  const unit = BEAT_UNIT_QUARTERS[text(metronome[1], "beat-unit") ?? "quarter"] ?? 1;
  const dotted = /<beat-unit-dot\b/.test(metronome[1]) ? 1.5 : 1;
  return perMinute > 0 ? perMinute * unit * dotted : null;
}

interface Event {
  /** null for a rest. */
  pitch: ScanPitch | null;
  duration: number;
  bar: number;
  /** Second half of a tie: the same note still sounding, not a new one. */
  continuation: boolean;
  chord: boolean;
  grace: boolean;
  outsideKey: boolean;
}

/** String a pitch falls on in first position (the highest open string at or below it). */
function stringOf(midi: number): number {
  let string = 0;
  OPEN_STRINGS.forEach((open, i) => {
    if (open <= midi) string = i;
  });
  return string;
}

export function scanScore(xml: string): ScoreScan {
  const part = /<part\b[^>]*>([\s\S]*?)<\/part>/.exec(xml)?.[1] ?? "";
  const measureRe = /<measure\b([^>]*)>([\s\S]*?)<\/measure>/g;
  const itemRe = /<(attributes|note|direction|sound)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;

  const numbers: string[] = [];
  const signatures: string[] = [];
  const events: Event[] = [];
  /** Length of each bar in quarter notes. */
  const lengths: number[] = [];

  let divisions = 1;
  let clef: ScoreScan["clef"] = null;
  let firstKey: { fifths: number; mode: "major" | "minor" | null } | null = null;
  let firstTime: { beats: number; beatType: number } | null = null;
  let keyChanges = false;
  let timeChanges = false;
  let keyAlter = keyAlterations(0);
  let tempo: number | null = null;
  let firstImplicit = false;

  let match: RegExpExecArray | null;
  while ((match = measureRe.exec(part))) {
    const bar = numbers.length;
    const attrs = match[1];
    numbers.push(/\bnumber="([^"]*)"/.exec(attrs)?.[1] ?? String(bar + 1));
    if (bar === 0) firstImplicit = /\bimplicit="yes"/.test(attrs);

    const signature: string[] = [];
    let length = 0;
    itemRe.lastIndex = 0;
    let item: RegExpExecArray | null;
    while ((item = itemRe.exec(match[2]))) {
      const [whole, tag, , body = ""] = item;

      if (tag === "attributes") {
        divisions = num(body, "divisions") ?? divisions;
        const fifths = num(body, "fifths");
        if (fifths != null) {
          const mode = text(body, "mode");
          if (!firstKey) firstKey = { fifths, mode: mode === "minor" ? "minor" : mode === "major" ? "major" : null };
          else if (fifths !== firstKey.fifths) keyChanges = true;
          keyAlter = keyAlterations(fifths);
        }
        const beats = num(body, "beats");
        const beatType = num(body, "beat-type");
        if (beats && beatType) {
          if (!firstTime) firstTime = { beats, beatType };
          else if (beats !== firstTime.beats || beatType !== firstTime.beatType) timeChanges = true;
        }
        if (!clef) {
          const sign = text(body, "sign");
          if (sign) clef = { sign, line: num(body, "line") };
        }
        continue;
      }

      if (tag !== "note") {
        tempo ??= tempoOf(whole);
        continue;
      }

      // A grand staff is read from its top line only.
      if ((num(body, "staff") ?? 1) > 1) continue;
      const grace = /<grace\b/.test(body);
      const chord = /<chord\b/.test(body);
      const duration = grace ? 0 : (num(body, "duration") ?? 0) / divisions;
      const step = text(body, "step");
      const octave = num(body, "octave");
      const rest = /<rest\b/.test(body) || !step || octave == null || !(step in STEP_TO_SEMITONE);
      if (!chord) length += duration;

      if (rest) {
        signature.push(`r:${duration}`);
        events.push({ pitch: null, duration, bar, continuation: false, chord, grace, outsideKey: false });
        continue;
      }
      const alter = Math.round(num(body, "alter") ?? 0);
      const midi = STEP_TO_SEMITONE[step] + (octave + 1) * 12 + alter;
      const ties = Array.from(body.matchAll(/<tie\b[^>]*\btype="(start|stop)"/g), (t) => t[1]);
      signature.push(`${chord ? "+" : ""}${midi}:${duration}`);
      events.push({
        pitch: { step, alter, octave, midi },
        duration,
        bar,
        continuation: ties.includes("stop"),
        chord,
        grace,
        outsideKey: alter !== (keyAlter[step] ?? 0),
      });
    }
    signatures.push(signature.join(" "));
    lengths.push(length);
  }

  // ── Key and hand shape ──────────────────────────────────────────────────────
  const pitched = events.filter((e): e is Event & { pitch: ScanPitch } => e.pitch != null);
  const sounded = pitched.filter((e) => !e.continuation);
  const strings = [...new Set(pitched.map((e) => stringOf(e.pitch.midi)))].sort((a, b) => a - b);

  let key: ScoreScan["key"] = null;
  if (firstKey) {
    // A minor key has the hand shapes of its relative major: same signature.
    const handKey = HAND_KEYS.find((k) => k.fifths === firstKey!.fifths);
    key = {
      ...firstKey,
      altered: keySignatureLetters(firstKey.fifths),
      hand: handKey ? strings.map((string) => ({ string, close: stringShape(handKey, string).close })) : null,
      changes: keyChanges,
    };
  }

  // ── Time and pickup ─────────────────────────────────────────────────────────
  let time: ScoreScan["time"] = null;
  if (firstTime) {
    const { beats, beatType } = firstTime;
    const compound = beatType === 8 && beats % 3 === 0 && beats > 3;
    const barQuarters = (beats * 4) / beatType;
    const first = lengths[0] ?? 0;
    const short = lengths.length > 1 && first > 0 && first < barQuarters - 1e-6;
    time = {
      beats,
      beatType,
      compound,
      pulses: compound ? beats / 3 : beats,
      pickup: short || (firstImplicit && first > 0 && first < barQuarters) ? (first * beatType) / 4 : null,
      changes: timeChanges,
    };
  }

  // ── What repeats ────────────────────────────────────────────────────────────
  // Runs of bars identical to an earlier run; each bar is reported once, with the longest match.
  const repeats: ScanRepeat[] = [];
  const hasNotes = signatures.map((s) => /(^|\s)\+?\d/.test(s));
  for (let j = 1; j < signatures.length; ) {
    let best = { i: -1, n: 0 };
    for (let i = 0; i < j; i++) {
      let n = 0;
      while (i + n < j && j + n < signatures.length && hasNotes[j + n] && signatures[i + n] === signatures[j + n]) n++;
      if (n > best.n) best = { i, n };
    }
    if (best.n === 0) {
      j++;
      continue;
    }
    repeats.push({
      from: [numbers[best.i], numbers[best.i + best.n - 1]],
      to: [numbers[j], numbers[j + best.n - 1]],
      bars: best.n,
    });
    j += best.n;
  }

  // ── Accidentals outside the key signature ───────────────────────────────────
  const byName = new Map<string, ScanAccidental>();
  for (const e of sounded) {
    if (!e.outsideKey) continue;
    const id = `${e.pitch.step}${e.pitch.alter}`;
    const entry = byName.get(id) ?? { step: e.pitch.step, alter: e.pitch.alter, bars: [], count: 0 };
    entry.count++;
    if (entry.bars[entry.bars.length - 1] !== numbers[e.bar]) entry.bars.push(numbers[e.bar]);
    byName.set(id, entry);
  }

  // ── Range ───────────────────────────────────────────────────────────────────
  let range: ScoreScan["range"] = null;
  if (pitched.length) {
    let low = pitched[0].pitch;
    let high = pitched[0].pitch;
    for (const { pitch } of pitched) {
      if (pitch.midi < low.midi) low = pitch;
      if (pitch.midi > high.midi) high = pitch;
    }
    range = { low, high, firstPosition: high.midi <= FIRST_POSITION_TOP, strings };
  }

  // ── Largest leap ────────────────────────────────────────────────────────────
  let leap: ScoreScan["leap"] = null;
  const line = sounded.filter((e) => !e.chord && !e.grace);
  for (let i = 1; i < line.length; i++) {
    const semitones = Math.abs(line[i].pitch.midi - line[i - 1].pitch.midi);
    if (semitones > (leap?.semitones ?? 0)) {
      leap = { semitones, from: line[i - 1].pitch, to: line[i].pitch, bar: numbers[line[i].bar] };
    }
  }

  return {
    bars: numbers.length,
    clef,
    key,
    time,
    tempo: {
      written: tempo,
      firstReading: tempo ? Math.max(40, Math.round((tempo * FIRST_READING_RATIO) / 4) * 4) : DEFAULT_FIRST_READING,
    },
    repeats,
    accidentals: [...byName.values()],
    range,
    leap,
  };
}
