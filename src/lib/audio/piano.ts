/** A plain piano-like voice (struck, then decaying) for the keyboard page. Created on first use. */
import * as Tone from "tone";
import { bindMasterVolume } from "./masterTone";

let synth: Tone.PolySynth | null = null;

/** The shared voice, for anything that schedules its own notes (score playback). */
export function pianoVoice(): Tone.PolySynth {
  bindMasterVolume();
  if (!synth) {
    const filter = new Tone.Filter(2600, "lowpass").toDestination();
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle8" },
      envelope: { attack: 0.005, decay: 0.9, sustain: 0.12, release: 0.6 },
      volume: -10,
    }).connect(filter);
  }
  return synth;
}

const frequency = (midi: number) => Tone.Frequency(midi, "midi").toFrequency();

export async function playPiano(midis: number[], seconds = 1.4) {
  await Tone.start();
  pianoVoice().triggerAttackRelease(midis.map(frequency), seconds);
}

/** Wake the audio from a click, so keys played later on a MIDI keyboard can sound. */
export async function preparePiano() {
  await Tone.start();
  pianoVoice();
}

/**
 * A key going down on a MIDI keyboard: it sounds until `pianoRelease`. `velocity` is 0–1.
 * Browsers only start audio from a click or a key press on the page, and a MIDI key is neither;
 * until then the note is skipped rather than queued (queued notes would all sound at once later).
 */
export function pianoAttack(midi: number, velocity = 0.8) {
  if (Tone.getContext().state !== "running") {
    void Tone.start().catch(() => {});
    return;
  }
  // Soft playing still has to be heard, so the floor is not silence.
  pianoVoice().triggerAttack(frequency(midi), Tone.now(), 0.15 + 0.85 * Math.min(1, Math.max(0, velocity)));
}

export function pianoRelease(midi: number) {
  if (!synth) return;
  synth.triggerRelease(frequency(midi), Tone.now());
}
