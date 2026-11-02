/** Play a single reference note with the app's violin synth (created on first use). */
import * as Tone from "tone";
import { createViolinSynth, type ViolinSynthEngine } from "./violinSynth";
import { bindMasterVolume } from "./masterTone";

let engine: Promise<ViolinSynthEngine> | null = null;

export async function playNote(midi: number, seconds = 1.2) {
  await Tone.start();
  bindMasterVolume();
  engine ??= createViolinSynth();
  const { synth } = await engine;
  synth.triggerAttackRelease(Tone.Frequency(midi, "midi").toFrequency(), seconds);
}
