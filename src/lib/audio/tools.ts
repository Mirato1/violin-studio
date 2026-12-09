/**
 * Everyday practice tools: a drone, sustained open strings and a free-running metronome.
 * They live in a module-level store, not in a component, so they keep sounding while
 * you move to another page (start a drone here, then go and read a score).
 */
import * as Tone from "tone";
import { bindMasterVolume } from "./masterTone";
import { setToolsSounding } from "./toolsStatus";

export const MIN_BPM = 40;
export const MAX_BPM = 208;
export const METERS = [2, 3, 4, 6] as const;
export type Meter = (typeof METERS)[number];

export interface ToolsState {
  drone: { on: boolean; midi: number; level: number };
  /** MIDI numbers of the open strings currently sounding. */
  strings: number[];
  metronome: { on: boolean; bpm: number; beats: Meter; beat: number | null };
}

const STORAGE_KEY = "violin-studio-tools";
const DEFAULT: ToolsState = {
  drone: { on: false, midi: 62, level: 0.5 },
  strings: [],
  metronome: { on: false, bpm: 72, beats: 4, beat: null },
};

let state: ToolsState = DEFAULT;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!stored) return;
    const bpm = Number(stored.bpm);
    const beats = Number(stored.beats) as Meter;
    const midi = Number(stored.midi);
    const level = Number(stored.level);
    state = {
      ...state,
      drone: {
        on: false,
        midi: Number.isFinite(midi) ? midi : DEFAULT.drone.midi,
        level: Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : DEFAULT.drone.level,
      },
      metronome: {
        on: false,
        bpm: Number.isFinite(bpm) ? clampBpm(bpm) : DEFAULT.metronome.bpm,
        beats: METERS.includes(beats) ? beats : DEFAULT.metronome.beats,
        beat: null,
      },
    };
  } catch {
    // unreadable storage: keep the defaults
  }
}

function update(next: Partial<ToolsState>) {
  state = { ...state, ...next };
  setToolsSounding(state.drone.on || state.metronome.on || state.strings.length > 0);
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ midi: state.drone.midi, level: state.drone.level, bpm: state.metronome.bpm, beats: state.metronome.beats })
    );
  } catch {
    // private mode etc.
  }
  listeners.forEach((l) => l());
}

export function getToolsState(): ToolsState {
  load();
  return state;
}

export const getServerToolsState = () => DEFAULT;

export function subscribeTools(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const clampBpm = (bpm: number) => Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)));

async function ready() {
  await Tone.start();
  bindMasterVolume();
}

/* ---------- sustained tones ---------- */

interface Voice {
  setGain(gain: number): void;
  stop(): void;
}

/** A steady bowed-like tone with no vibrato, so beats against it are easy to hear. */
function sustain(midi: number, gain: number): Voice {
  const frequency = Tone.Frequency(midi, "midi").toFrequency();
  const osc = new Tone.Oscillator(frequency, "sawtooth");
  const filter = new Tone.Filter(Math.min(3200, frequency * 5), "lowpass");
  const out = new Tone.Gain(0).toDestination();
  osc.chain(filter, out);
  osc.start();
  out.gain.rampTo(gain, 0.15);
  return {
    setGain: (g) => out.gain.rampTo(g, 0.05),
    stop: () => {
      out.gain.rampTo(0, 0.15);
      window.setTimeout(() => {
        osc.dispose();
        filter.dispose();
        out.dispose();
      }, 300);
    },
  };
}

const DRONE_GAIN = 0.3;
let droneVoices: Voice[] = [];

function stopDroneVoices() {
  droneVoices.forEach((v) => v.stop());
  droneVoices = [];
}

function startDroneVoices() {
  stopDroneVoices();
  const { midi, level } = state.drone;
  // The octave below gives the drone body; the written pitch on top keeps it easy to match.
  droneVoices = [sustain(midi - 12, level * DRONE_GAIN), sustain(midi, level * DRONE_GAIN * 0.6)];
}

export async function toggleDrone() {
  load();
  if (state.drone.on) {
    stopDroneVoices();
    update({ drone: { ...state.drone, on: false } });
    return;
  }
  await ready();
  update({ drone: { ...state.drone, on: true } });
  startDroneVoices();
}

export function setDroneNote(midi: number) {
  update({ drone: { ...state.drone, midi } });
  if (state.drone.on) startDroneVoices();
}

export function setDroneLevel(level: number) {
  update({ drone: { ...state.drone, level } });
  droneVoices.forEach((v, i) => v.setGain(level * DRONE_GAIN * (i ? 0.6 : 1)));
}

const stringVoices = new Map<number, Voice>();

export async function toggleString(midi: number) {
  const voice = stringVoices.get(midi);
  if (voice) {
    voice.stop();
    stringVoices.delete(midi);
  } else {
    await ready();
    stringVoices.set(midi, sustain(midi, 0.13));
  }
  update({ strings: [...stringVoices.keys()] });
}

/* ---------- metronome ---------- */

let click: Tone.Synth | null = null;
let scheduler: number | null = null;
let nextTime = 0;
let nextBeat = 0;
let beatTimers: number[] = [];

/** In 6/8 the bar is felt in two: accent the first beat, mark the fourth lightly. */
const pitchFor = (beat: number, beats: Meter) => (beat === 0 ? "C6" : beats === 6 && beat === 3 ? "A5" : "G5");

function schedule() {
  if (!click) return;
  const { bpm, beats } = state.metronome;
  while (nextTime < Tone.now() + 0.12) {
    const beat = nextBeat;
    const time = nextTime;
    click.triggerAttackRelease(pitchFor(beat, beats), 0.03, time);
    beatTimers.push(
      window.setTimeout(() => {
        if (state.metronome.on) update({ metronome: { ...state.metronome, beat } });
      }, Math.max(0, (time - Tone.now()) * 1000))
    );
    nextTime += 60 / bpm;
    nextBeat = (nextBeat + 1) % beats;
  }
  if (beatTimers.length > 64) beatTimers = beatTimers.slice(-16);
}

function stopMetronome() {
  if (scheduler != null) window.clearInterval(scheduler);
  scheduler = null;
  beatTimers.forEach((t) => window.clearTimeout(t));
  beatTimers = [];
  update({ metronome: { ...state.metronome, on: false, beat: null } });
}

export async function toggleMetronome() {
  load();
  if (state.metronome.on) {
    stopMetronome();
    return;
  }
  await ready();
  click ??= new Tone.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
    volume: -14,
  }).toDestination();
  nextTime = Tone.now() + 0.06;
  nextBeat = 0;
  update({ metronome: { ...state.metronome, on: true, beat: null } });
  scheduler = window.setInterval(schedule, 25);
}

export function setMetronomeBpm(bpm: number) {
  update({ metronome: { ...state.metronome, bpm: clampBpm(bpm) } });
}

export function setMetronomeBeats(beats: Meter) {
  nextBeat = 0;
  update({ metronome: { ...state.metronome, beats, beat: null } });
}
