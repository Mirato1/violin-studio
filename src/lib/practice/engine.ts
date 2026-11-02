/**
 * Playback for practice: reference violin, metronome, looping and tempo changes,
 * all on Tone's transport so the tempo can change without rescheduling.
 * Positions are quarter notes (Tone's transport beat = quarter note).
 */
import * as Tone from "tone";
import { createViolinSynth, disposeViolinSynth, type ViolinSynthEngine } from "@/lib/audio/violinSynth";
import { bindMasterVolume } from "@/lib/audio/masterTone";
import type { Timeline } from "./timeline";

const ticks = (quarters: number) => `${Math.round(quarters * Tone.getTransport().PPQ)}i`;

export interface EngineOptions {
  reference: boolean;
  metronome: boolean;
}

export class PracticeEngine {
  private violin: ViolinSynthEngine | null = null;
  private click: Tone.Synth | null = null;
  private timeline: Timeline | null = null;
  private beat = 1;
  private options: EngineOptions = { reference: true, metronome: false };
  private loopHandlers = new Set<() => void>();
  private endHandlers = new Set<() => void>();
  private onTransportLoop = () => this.loopHandlers.forEach((h) => h());

  /** Must be called from a user gesture (browsers block audio otherwise). */
  async init() {
    await Tone.start();
    bindMasterVolume();
    if (this.violin) return;
    this.violin = await createViolinSynth();
    this.click = new Tone.Synth({
      oscillator: { type: "square" },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -14,
    }).toDestination();
    Tone.getTransport().on("loop", this.onTransportLoop);
  }

  /** Load a piece. `beat` is the metronome pulse in quarters (e.g. 1 for x/4, 0.5 for x/8). */
  load(timeline: Timeline, beat: number) {
    this.stop();
    this.timeline = timeline;
    this.beat = beat > 0 ? beat : 1;
    this.schedule();
  }

  private schedule() {
    const transport = Tone.getTransport();
    transport.cancel();
    const timeline = this.timeline;
    if (!timeline || !this.violin || !this.click) return;
    const violin = this.violin.synth;
    const click = this.click;

    for (const note of timeline.notes) {
      const frequency = Tone.Frequency(note.midi, "midi").toFrequency();
      const duration = ticks(Math.max(0.05, note.end - note.start) * 0.95);
      transport.schedule((time) => {
        if (this.options.reference) violin.triggerAttackRelease(frequency, duration, time);
      }, ticks(note.start));
    }

    const downbeats = new Set(timeline.measures.map((m) => Math.round(m.start * 1000)));
    for (let q = 0; q < timeline.length; q += this.beat) {
      const accent = downbeats.has(Math.round(q * 1000));
      transport.schedule((time) => {
        if (this.options.metronome) click.triggerAttackRelease(accent ? "C6" : "G5", 0.03, time);
      }, ticks(q));
    }

    transport.schedule(() => {
      if (!transport.loop) {
        Tone.getDraw().schedule(() => {
          this.stop();
          this.endHandlers.forEach((h) => h());
        }, Tone.now());
      }
    }, ticks(timeline.length));
  }

  setOptions(options: Partial<EngineOptions>) {
    this.options = { ...this.options, ...options };
    if (options.reference === false) this.violin?.synth.releaseAll();
  }

  setBpm(bpm: number) {
    Tone.getTransport().bpm.value = bpm;
  }

  /** Loop between two quarter positions, or play straight through with `null`. */
  setLoop(range: { start: number; end: number } | null) {
    const transport = Tone.getTransport();
    if (range && range.end > range.start) {
      transport.setLoopPoints(ticks(range.start), ticks(range.end));
      transport.loop = true;
    } else {
      transport.loop = false;
    }
  }

  play(from = 0) {
    const transport = Tone.getTransport();
    if (transport.state === "paused") transport.start();
    else transport.start(undefined, ticks(from));
  }

  pause() {
    Tone.getTransport().pause();
    this.violin?.synth.releaseAll();
  }

  stop() {
    Tone.getTransport().stop();
    this.violin?.synth.releaseAll();
  }

  get playing() {
    return Tone.getTransport().state === "started";
  }

  /** The quarter position currently being heard (the transport runs slightly ahead). */
  position(): number {
    const transport = Tone.getTransport();
    if (transport.state === "stopped") return 0;
    return transport.getTicksAtTime(Tone.getContext().currentTime) / transport.PPQ;
  }

  onLoop(handler: () => void) {
    this.loopHandlers.add(handler);
    return () => this.loopHandlers.delete(handler);
  }

  onEnd(handler: () => void) {
    this.endHandlers.add(handler);
    return () => this.endHandlers.delete(handler);
  }

  dispose() {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    transport.loop = false;
    transport.off("loop", this.onTransportLoop);
    if (this.violin) disposeViolinSynth(this.violin);
    this.click?.dispose();
    this.violin = null;
    this.click = null;
  }
}
