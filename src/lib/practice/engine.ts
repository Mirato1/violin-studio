/**
 * Playback for practice: reference violin (or piano), metronome, looping and tempo changes,
 * all on Tone's transport so the tempo can change without rescheduling.
 * Positions are quarter notes (Tone's transport beat = quarter note).
 */
import * as Tone from "tone";
import { createViolinSynth, disposeViolinSynth, type ViolinSynthEngine } from "@/lib/audio/violinSynth";
import { bindMasterVolume } from "@/lib/audio/masterTone";
import { pianoVoice } from "@/lib/audio/piano";
import type { Instrument } from "@/lib/score/instrument";
import type { Timeline, TimelineNote } from "./timeline";

const ticks = (quarters: number) => `${Math.round(quarters * Tone.getTransport().PPQ)}i`;

/** Which hand of a piano score the guide plays. */
export type Hands = "both" | "right" | "left";

export interface EngineOptions {
  reference: boolean;
  metronome: boolean;
  hands: Hands;
}

export class PracticeEngine {
  /** What plays the notes: the violin synth, or the piano voice shared with the keyboard page. */
  private voice: Tone.PolySynth | null = null;
  private violin: ViolinSynthEngine | null = null;
  private click: Tone.Synth | null = null;
  private timeline: Timeline | null = null;
  private beat = 1;
  private options: EngineOptions = { reference: true, metronome: false, hands: "both" };
  private loopHandlers = new Set<() => void>();
  private endHandlers = new Set<() => void>();
  private countHandlers = new Set<(beat: number | null) => void>();
  private countTimers: number[] = [];
  /** Where playback will start once the count-in is over, or null when not counting. */
  private countingFrom: number | null = null;
  /** Audio-clock time at which the count-in ends and the music starts. */
  private countEnds = 0;
  private onTransportLoop = () => this.loopHandlers.forEach((h) => h());

  /** Must be called from a user gesture (browsers block audio otherwise). */
  async init(instrument: Instrument = "violin") {
    await Tone.start();
    bindMasterVolume();
    if (this.voice) return;
    if (instrument === "piano") {
      this.voice = pianoVoice();
    } else {
      this.violin = await createViolinSynth();
      this.voice = this.violin.synth;
    }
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
    if (!timeline || !this.voice || !this.click) return;
    const voice = this.voice;
    const click = this.click;

    for (const note of timeline.notes) {
      const frequency = Tone.Frequency(note.midi, "midi").toFrequency();
      const duration = ticks(Math.max(0.05, note.end - note.start) * 0.95);
      transport.schedule((time) => {
        if (this.options.reference && this.inGuide(note)) voice.triggerAttackRelease(frequency, duration, time);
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

  /** On a grand staff the upper staff is the right hand; a single staff counts as the right hand. */
  private inGuide(note: TimelineNote) {
    const { hands } = this.options;
    return hands === "both" || (hands === "right") === (note.staff <= 1);
  }

  setOptions(options: Partial<EngineOptions>) {
    const silenced = options.reference === false || (options.hands != null && options.hands !== this.options.hands);
    this.options = { ...this.options, ...options };
    if (silenced) this.voice?.releaseAll();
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

  /**
   * Start from a quarter position. With `countIn`, one bar of clicks is heard first
   * (plus the missing beats when starting on a pickup bar), at the current tempo.
   */
  play(from = 0, countIn = false) {
    const transport = Tone.getTransport();
    if (transport.state === "paused") {
      transport.start();
      return;
    }
    this.clearCount();
    const beats = countIn ? this.countInBeats(from) : null;
    if (!beats || !this.click) {
      transport.start(undefined, ticks(from));
      return;
    }
    const click = this.click;
    const seconds = (60 / transport.bpm.value) * this.beat;
    const start = Tone.now() + 0.1;
    this.countingFrom = from;
    for (let k = 0; k < beats.total; k++) {
      const time = start + k * seconds;
      const inBar = k % beats.perBar;
      // Fire a little early and hand the exact time to the audio clock.
      const timer = window.setTimeout(() => {
        click.triggerAttackRelease(inBar === 0 ? "C6" : "G5", 0.03, time);
        this.countHandlers.forEach((h) => h(inBar + 1));
      }, Math.max(0, (time - Tone.now() - 0.05) * 1000));
      this.countTimers.push(timer);
    }
    const begin = start + beats.total * seconds;
    this.countEnds = begin;
    this.countTimers.push(
      window.setTimeout(() => {
        this.countingFrom = null;
        this.countTimers = [];
        this.countHandlers.forEach((h) => h(null));
      }, Math.max(0, (begin - Tone.now()) * 1000))
    );
    transport.start(begin, ticks(from));
  }

  /** Clicks to count before starting at `from`: a full bar, plus the rest of the bar before a pickup. */
  private countInBeats(from: number): { total: number; perBar: number } | null {
    const measures = this.timeline?.measures;
    if (!measures?.length) return null;
    const lengths = measures.map((m) => Math.round((m.end - m.start) * 1000));
    const tally = new Map<number, number>();
    for (const l of lengths) tally.set(l, (tally.get(l) ?? 0) + 1);
    const full = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0] / 1000;
    const index = measures.findIndex((m) => from >= m.start - 1e-6 && from < m.end - 1e-6);
    const current = index >= 0 ? lengths[index] / 1000 : full;
    const perBar = Math.max(1, Math.round(full / this.beat));
    const missing = current < full - 1e-3 ? Math.round((full - current) / this.beat) : 0;
    return { total: perBar + missing, perBar };
  }

  private clearCount() {
    this.countTimers.forEach((t) => window.clearTimeout(t));
    this.countTimers = [];
    if (this.countingFrom != null) {
      this.countingFrom = null;
      this.countHandlers.forEach((h) => h(null));
    }
  }

  pause() {
    // Pausing during the count-in has nothing to resume: cancel the pending start.
    if (this.countingFrom != null) {
      this.stop();
      return;
    }
    Tone.getTransport().pause();
    this.voice?.releaseAll();
  }

  stop() {
    this.clearCount();
    Tone.getTransport().stop();
    this.voice?.releaseAll();
  }

  get paused() {
    return Tone.getTransport().state === "paused";
  }

  get playing() {
    return Tone.getTransport().state === "started";
  }

  /** The quarter position currently being heard (the transport runs slightly ahead). */
  position(): number {
    const transport = Tone.getTransport();
    if (this.countingFrom != null) return this.countingFrom;
    if (transport.state === "stopped") return 0;
    return transport.getTicksAtTime(Tone.getContext().currentTime) / transport.PPQ;
  }

  /**
   * Like `position`, but during the count-in it runs up to the starting point instead of waiting on it,
   * so a key played a little before the first note is that much early and not dead on it.
   */
  inputPosition(): number {
    if (this.countingFrom == null) return this.position();
    const transport = Tone.getTransport();
    const ahead = Math.max(0, this.countEnds - Tone.getContext().currentTime);
    return this.countingFrom - ahead * (transport.bpm.value / 60);
  }

  onLoop(handler: () => void) {
    this.loopHandlers.add(handler);
    return () => this.loopHandlers.delete(handler);
  }

  /** Called with the beat being counted (1-based) during the count-in, then with null. */
  onCount(handler: (beat: number | null) => void) {
    this.countHandlers.add(handler);
    return () => this.countHandlers.delete(handler);
  }

  onEnd(handler: () => void) {
    this.endHandlers.add(handler);
    return () => this.endHandlers.delete(handler);
  }

  dispose() {
    const transport = Tone.getTransport();
    this.clearCount();
    transport.stop();
    transport.cancel();
    transport.loop = false;
    transport.off("loop", this.onTransportLoop);
    // The piano voice is shared with the rest of the app: silence it, never dispose it.
    this.voice?.releaseAll();
    if (this.violin) disposeViolinSynth(this.violin);
    this.click?.dispose();
    this.voice = null;
    this.violin = null;
    this.click = null;
  }
}
