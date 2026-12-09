/** A plain piano-like voice (struck, then decaying) for the keyboard page. Created on first use. */
import * as Tone from "tone";
import { bindMasterVolume } from "./masterTone";

let synth: Tone.PolySynth | null = null;

export async function playPiano(midis: number[], seconds = 1.4) {
  await Tone.start();
  bindMasterVolume();
  if (!synth) {
    const filter = new Tone.Filter(2600, "lowpass").toDestination();
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle8" },
      envelope: { attack: 0.005, decay: 0.9, sustain: 0.12, release: 0.6 },
      volume: -10,
    }).connect(filter);
  }
  synth.triggerAttackRelease(
    midis.map((m) => Tone.Frequency(m, "midi").toFrequency()),
    seconds
  );
}
