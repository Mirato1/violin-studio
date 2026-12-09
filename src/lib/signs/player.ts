/**
 * Plays one glossary example at a time so the sign can be heard: bowed notes on a sustained voice
 * (a slur keeps the same attack and only changes pitch), pizzicato on a plucked one. The state
 * lives in a module-level store, as in the rhythm player, so every card knows what is sounding.
 */
import * as Tone from "tone";
import { bindMasterVolume } from "@/lib/audio/masterTone";
import { signTimeline, type SignExample } from "./notation";

export interface SignPlayback {
  /** Id of the example that is playing, or null. */
  id: string | null;
  /** Index of the written note sounding right now. */
  note: number | null;
}

const IDLE: SignPlayback = { id: null, note: null };
const LEAD_IN = 0.08;

let state = IDLE;
const listeners = new Set<() => void>();
let run = 0;
let timers: number[] = [];
let voice: { silence(): void } | null = null;

function set(next: SignPlayback) {
  state = next;
  listeners.forEach((l) => l());
}

export const getSignPlayback = () => state;
export const getServerSignPlayback = () => IDLE;

export function subscribeSigns(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function stopSign() {
  run++;
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
  voice?.silence();
  voice = null;
  if (state.id != null) set(IDLE);
}

const frequency = (midi: number) => Tone.Frequency(midi, "midi").toFrequency();

export async function playSign(example: SignExample) {
  stopSign();
  const mine = ++run;
  set({ id: example.id, note: null });
  try {
    await Tone.start();
  } catch {
    if (mine === run) stopSign();
    return;
  }
  if (mine !== run) return;
  bindMasterVolume();

  const out = new Tone.Gain(1).toDestination();
  const filter = new Tone.Filter(2600, "lowpass").connect(out);
  const bow = new Tone.Synth({
    oscillator: { type: "sawtooth" },
    envelope: { attack: 0.03, decay: 0.12, sustain: 0.8, release: 0.07 },
    volume: -12,
  }).connect(filter);
  const pluck = new Tone.Synth({
    oscillator: { type: "triangle" },
    envelope: { attack: 0.002, decay: 0.32, sustain: 0, release: 0.1 },
    volume: -4,
  }).connect(out);
  voice = {
    silence: () => {
      out.gain.rampTo(0, 0.03);
      window.setTimeout(() => {
        bow.dispose();
        pluck.dispose();
        filter.dispose();
        out.dispose();
      }, 200);
    },
  };

  const timeline = signTimeline(example);
  const start = Tone.now() + LEAD_IN;
  const at = (time: number, fn: () => void) => {
    timers.push(
      window.setTimeout(() => {
        if (mine === run) fn();
      }, Math.max(0, (time - Tone.now()) * 1000))
    );
  };

  for (const stroke of timeline.strokes) {
    const [first, ...rest] = stroke.pitches;
    if (stroke.pluck) {
      pluck.triggerAttackRelease(frequency(first.midi), 0.3, start + stroke.start, stroke.velocity);
      continue;
    }
    bow.triggerAttackRelease(frequency(first.midi), stroke.end - stroke.start, start + stroke.start, stroke.velocity);
    for (const pitch of rest) bow.setNote(frequency(pitch.midi), start + pitch.time);
  }
  for (const cue of timeline.cues) at(start + cue.time, () => set({ id: example.id, note: cue.note }));
  at(start + timeline.total + 0.15, stopSign);
}
