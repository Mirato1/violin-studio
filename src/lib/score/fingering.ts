import type { ViolinString } from "@/types/violin";
import type { PlayableNote } from "@/types/score";
import { VIOLIN_NOTES } from "@/data/violinNotes";
import { pickBestCandidate, smoothPositions } from "@/lib/violin/positionScoring";

const MIN_MIDI = Math.min(...VIOLIN_NOTES.map((n) => n.midiNumber));
const MAX_MIDI = Math.max(...VIOLIN_NOTES.map((n) => n.midiNumber));
const LOOK_AHEAD = 8;

export interface SuggestedFingering {
  finger: number;
  string: ViolinString;
  /** 1 = first position */
  position: number;
}

const inRange = (midi: number) => midi >= MIN_MIDI && midi <= MAX_MIDI;

/**
 * Suggest string, finger and position for a monophonic sequence of MIDI pitches.
 * Returns one entry per input pitch; `null` where the pitch is outside the violin's range.
 */
export function suggestFingerings(midis: number[]): (SuggestedFingering | null)[] {
  const notes: PlayableNote[] = [];
  const sourceIndex: number[] = [];
  let lastString: string | undefined;
  let lastPosition = 1;

  midis.forEach((midi, i) => {
    if (!inRange(midi)) return;

    const upcoming: number[] = [];
    for (let j = i + 1; j < midis.length && upcoming.length < LOOK_AHEAD; j++) {
      if (inRange(midis[j])) upcoming.push(midis[j]);
    }

    const best = pickBestCandidate(midi, lastString, lastPosition, upcoming);
    if (!best) return;

    notes.push({
      id: String(i),
      midiNumber: midi,
      noteName: best.name,
      string: best.string,
      finger: best.finger,
      startTimeSec: 0,
      durationSec: 0,
      staffPosition: best.staffPosition,
      accidental: best.accidental,
      position: best.position === 1 ? undefined : best.position,
    });
    sourceIndex.push(i);
    lastString = best.string;
    lastPosition = best.position;
  });

  smoothPositions(notes);

  const result: (SuggestedFingering | null)[] = midis.map(() => null);
  notes.forEach((n, k) => {
    result[sourceIndex[k]] = {
      finger: Number(n.finger),
      string: n.string,
      position: n.position ?? 1,
    };
  });
  return result;
}
