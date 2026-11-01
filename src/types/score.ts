import type { ViolinString, FingerNumber } from "./violin";

/**
 * A note mapped onto the violin: pitch, timing and the suggested fingering
 * (string, finger, position) produced by the position-scoring engine.
 */
export interface PlayableNote {
  id: string;
  midiNumber: number;
  noteName: string;
  string: ViolinString;
  finger: FingerNumber | number;
  startTimeSec: number;
  durationSec: number;
  staffPosition?: number;
  accidental?: "sharp" | "flat";
  position?: number;
  slurStart?: boolean;
  slurEnd?: boolean;
}
