/** Tuner maths: turn a frequency into a target note and a deviation in cents, for any reference A. */

export const DEFAULT_A4 = 440;
export const MIN_A4 = 438;
export const MAX_A4 = 445;
/** Within this many cents the note counts as in tune. */
export const IN_TUNE_CENTS = 5;

export type TunerMode = "violin" | "chromatic";

export const VIOLIN_STRINGS = [
  { letter: "G", midi: 55 },
  { letter: "D", midi: 62 },
  { letter: "A", midi: 69 },
  { letter: "E", midi: 76 },
] as const;

export const clampA4 = (hz: number) => Math.round(Math.min(MAX_A4, Math.max(MIN_A4, hz)));

/** Fractional MIDI number of a frequency when A4 sounds at `a4` Hz. */
export const frequencyToMidi = (hz: number, a4: number = DEFAULT_A4) => 69 + 12 * Math.log2(hz / a4);

export const midiToFrequency = (midi: number, a4: number = DEFAULT_A4) => a4 * 2 ** ((midi - 69) / 12);

export interface TunerReading {
  /** MIDI number of the note the meter measures against. */
  midi: number;
  /** Deviation from that note in cents (negative = flat), rounded. */
  cents: number;
  /** Index into VIOLIN_STRINGS of the closest open string (violin mode only). */
  string: number | null;
  /** True when the meter is measuring against that open string (within a semitone of it). */
  onString: boolean;
}

export function readTuning(hz: number, a4: number, mode: TunerMode): TunerReading {
  const midi = frequencyToMidi(hz, a4);
  const nearest = Math.round(midi);
  const chromatic = { midi: nearest, cents: Math.round((midi - nearest) * 100) };
  if (mode === "chromatic") return { ...chromatic, string: null, onString: false };

  let string = 0;
  VIOLIN_STRINGS.forEach((s, i) => {
    if (Math.abs(midi - s.midi) < Math.abs(midi - VIOLIN_STRINGS[string].midi)) string = i;
  });
  const offset = (midi - VIOLIN_STRINGS[string].midi) * 100;
  // Up to a semitone away the string is clearly what is being tuned: measure against it.
  if (Math.abs(offset) <= 100) return { midi: VIOLIN_STRINGS[string].midi, cents: Math.round(offset), string, onString: true };
  return { ...chromatic, string, onString: false };
}
