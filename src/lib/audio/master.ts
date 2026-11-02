/**
 * App-wide output volume, shared by every sound (guide violin, metronome, note previews).
 * Kept free of Tone.js so the header control doesn't pull the audio engine into every page;
 * `bindMasterVolume` in `masterTone.ts` applies it to Tone's output.
 */

export interface MasterVolume {
  /** 0–1, mapped to a perceptual (squared) gain curve. */
  level: number;
  muted: boolean;
}

const STORAGE_KEY = "violin-studio-volume";
/** A comfortable starting point: about −12 dB. */
const DEFAULT: MasterVolume = { level: 0.5, muted: false };

const listeners = new Set<() => void>();
let current: MasterVolume | null = null;

function load(): MasterVolume {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (stored && typeof stored.level === "number" && typeof stored.muted === "boolean") {
      return { level: Math.min(1, Math.max(0, stored.level)), muted: stored.muted };
    }
  } catch {
    // ignore unreadable storage
  }
  return DEFAULT;
}

export function getMasterVolume(): MasterVolume {
  current ??= load();
  return current;
}

export const getServerMasterVolume = () => DEFAULT;

export function setMasterVolume(next: Partial<MasterVolume>) {
  current = { ...getMasterVolume(), ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // private mode etc.: keep it for this session only
  }
  listeners.forEach((l) => l());
}

export function subscribeMasterVolume(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Decibels for a level on the squared curve (silence below the slider's first step). */
export function levelToDb(level: number) {
  return level <= 0.001 ? -Infinity : 20 * Math.log10(level * level);
}
