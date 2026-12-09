/**
 * Plays one rhythm example at a time: a metronome click on every pulse and a held tone for each
 * note. The state lives in a module-level store so any button on the page can tell what is
 * sounding, and starting another example replaces the current one.
 */
import * as Tone from "tone";
import { bindMasterVolume } from "@/lib/audio/masterTone";
import { parseRhythm, rhythmSounds, type RhythmExample } from "./notation";

export interface RhythmPlayback {
  /** Id of the example that is playing, or null. */
  id: string | null;
  /** Index of the figure sounding right now (null during the count-in). */
  note: number | null;
  /** Beat of the count-in bar being clicked, from 0. */
  countIn: number | null;
}

const IDLE: RhythmPlayback = { id: null, note: null, countIn: null };
const PITCH = "B4";
const LEAD_IN = 0.08;

let state = IDLE;
const listeners = new Set<() => void>();
let run = 0;
let timers: number[] = [];
let voice: { silence(): void } | null = null;

function set(next: RhythmPlayback) {
  state = next;
  listeners.forEach((l) => l());
}

export const getRhythmPlayback = () => state;
export const getServerRhythmPlayback = () => IDLE;

export function subscribeRhythm(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function stopRhythm() {
  run++;
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
  voice?.silence();
  voice = null;
  if (state.id != null) set(IDLE);
}

export async function playRhythm(example: RhythmExample, { countIn = false }: { countIn?: boolean } = {}) {
  stopRhythm();
  const mine = ++run;
  set({ id: example.id, note: null, countIn: null });
  try {
    await Tone.start();
  } catch {
    if (mine === run) stopRhythm();
    return;
  }
  if (mine !== run) return;
  bindMasterVolume();

  const rhythm = parseRhythm(example);
  const out = new Tone.Gain(1).toDestination();
  const click = new Tone.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
    volume: -14,
  }).connect(out);
  // Struck, then held for the written length, so a half note really sounds twice a quarter.
  const tone = new Tone.Synth({
    oscillator: { type: "triangle" },
    envelope: { attack: 0.004, decay: 0.18, sustain: 0.45, release: 0.05 },
    volume: -7,
  }).connect(out);
  voice = {
    silence: () => {
      out.gain.rampTo(0, 0.03);
      window.setTimeout(() => {
        click.dispose();
        tone.dispose();
        out.dispose();
      }, 200);
    },
  };

  const { unit, barLength, clickLength } = rhythm;
  const clicksPerBar = barLength / clickLength;
  const leadBars = countIn ? 1 : 0;
  const start = Tone.now() + LEAD_IN;
  const at = (time: number, fn: () => void) => {
    timers.push(
      window.setTimeout(() => {
        if (mine === run) fn();
      }, Math.max(0, (time - Tone.now()) * 1000))
    );
  };

  for (let i = 0; i < (leadBars + rhythm.bars) * clicksPerBar; i++) {
    const time = start + i * clickLength * unit;
    click.triggerAttackRelease(i % clicksPerBar === 0 ? "C6" : "G5", 0.03, time);
    if (i < leadBars * clicksPerBar) at(time, () => set({ id: example.id, note: null, countIn: i }));
  }

  const musicStart = start + leadBars * barLength * unit;
  for (const sound of rhythmSounds(rhythm)) {
    const seconds = sound.length * unit;
    tone.triggerAttackRelease(PITCH, Math.max(0.06, seconds * 0.9 - 0.03), musicStart + sound.start * unit);
  }
  rhythm.notes.forEach((note, index) => {
    at(musicStart + note.start * unit, () => set({ id: example.id, note: index, countIn: null }));
  });
  at(musicStart + rhythm.bars * barLength * unit, stopRhythm);
}
