/**
 * Whether a practice tool (drone, open string, metronome) is sounding right now.
 * Kept free of Tone.js, like `master.ts`, so the header can show it on every page
 * without loading the audio engine; `tools.ts` reports into it.
 */

let sounding = false;
const listeners = new Set<() => void>();

export const getToolsSounding = () => sounding;
export const getServerToolsSounding = () => false;

export function setToolsSounding(next: boolean) {
  if (next === sounding) return;
  sounding = next;
  listeners.forEach((l) => l());
}

export function subscribeToolsSounding(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
