"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PracticeEngine, type Hands } from "@/lib/practice/engine";
import { KeyJudge, playerHands, type KeyResults } from "@/lib/practice/keys";
import { median, PitchListener, type MicError } from "@/lib/practice/pitch";
import { notesAt, type Timeline, type TimelineNote } from "@/lib/practice/timeline";
import type { Instrument } from "@/lib/score/instrument";

export interface LoopRange {
  /** Measure indexes (inclusive) into `timeline.measures`. */
  from: number;
  to: number;
}

export interface Trainer {
  enabled: boolean;
  target: number;
  step: number;
}

export interface LivePitch {
  /** Nearest note as MIDI number. */
  note: number;
  /** Deviation from that note, in cents. */
  cents: number;
}

/** Only the steady middle of each note is judged; attacks and releases are ignored. */
const JUDGE_FROM = 0.2;
const JUDGE_TO = 0.85;
const MIN_SAMPLES = 3;
const LIVE_UPDATE_MS = 100;
/**
 * A key reaches the judge a little after the beat it was played on: the player follows what is heard,
 * which leaves the speakers later than the position the engine reports, and the keyboard adds its own delay.
 */
const KEY_LATENCY_SECONDS = 0.03;

/** What a MIDI keyboard needs to be judged against a piano score. */
export interface KeyJudging {
  /** A keyboard is connected. Without one nothing is judged. */
  enabled: boolean;
  /** Notes tied from the previous one: held, not struck again. */
  tied: ReadonlySet<string>;
}

const NO_KEYS: KeyJudging = { enabled: false, tied: new Set() };
/** Development only: `window.__simulateKeys = true` judges without a keyboard, and `window.__pressKey(midi)` plays a key. */
type KeyTestWindow = Window & { __simulateKeys?: boolean; __pressKey?: (midi: number) => void };

const signature = (t: Timeline) => `${t.length}:${t.notes.length}:${t.notes.map((n) => n.id).join(",")}`;

export function usePractice(
  timeline: Timeline | null,
  beat: number,
  onFrame: (q: number, active: TimelineNote[]) => void,
  instrument: Instrument = "violin",
  keys: KeyJudging = NO_KEYS
) {
  const engineRef = useRef<PracticeEngine | null>(null);
  const listenerRef = useRef<PitchListener | null>(null);
  const loadedSignature = useRef("");

  const [playing, setPlaying] = useState(false);
  const [bpm, setBpmState] = useState<number | null>(null);
  const [loop, setLoopState] = useState<LoopRange | null>(null);
  const [metronome, setMetronome] = useState(false);
  const [reference, setReference] = useState(true);
  /** Piano: the hand(s) the guide plays; the player takes the other. */
  const [hands, setHands] = useState<Hands>("both");
  const [countIn, setCountIn] = useState(true);
  const [count, setCount] = useState<number | null>(null);
  const [trainer, setTrainer] = useState<Trainer>({ enabled: false, target: 120, step: 4 });
  const [repetitions, setRepetitions] = useState(0);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<MicError | null>(null);
  const [live, setLive] = useState<LivePitch | null>(null);
  const [intonation, setIntonation] = useState<Record<string, number>>({});
  /** Piano with a MIDI keyboard: how the keys played compare with the score, or null when nothing is judged. */
  const [keyResults, setKeyResults] = useState<KeyResults | null>(null);
  const judgeRef = useRef<KeyJudge | null>(null);

  const effectiveBpm = bpm ?? timeline?.tempo ?? 80;

  // Refs the animation loop and engine callbacks read without re-subscribing.
  const player = playerHands(reference ? hands : "none");
  const state = useRef({ timeline, loop, trainer, bpm: effectiveBpm, onFrame, playing, player, keys });
  useEffect(() => {
    state.current = { timeline, loop, trainer, bpm: effectiveBpm, onFrame, playing, player, keys };
  });

  const loopQuarters = useCallback(
    (range: LoopRange | null) => {
      const ms = timeline?.measures;
      if (!range || !ms?.length) return null;
      const a = ms[Math.max(0, Math.min(range.from, range.to))];
      const b = ms[Math.min(ms.length - 1, Math.max(range.from, range.to))];
      return a && b ? { start: a.start, end: b.end } : null;
    },
    [timeline]
  );

  // Keep the engine in sync with the controls.
  useEffect(() => {
    engineRef.current?.setBpm(effectiveBpm);
  }, [effectiveBpm]);
  useEffect(() => {
    engineRef.current?.setOptions({ metronome, reference, hands });
  }, [metronome, reference, hands]);
  useEffect(() => {
    const quarters = loopQuarters(loop);
    engineRef.current?.setLoop(quarters);
    judgeRef.current?.setRange(quarters?.start ?? 0, quarters?.end, !!quarters);
  }, [loop, loopQuarters]);

  // Reload the schedule only when the music itself changed (not on zoom / annotation re-renders).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !timeline) return;
    const sig = signature(timeline);
    if (sig === loadedSignature.current) return;
    loadedSignature.current = sig;
    engine.load(timeline, beat);
    engine.setLoop(loopQuarters(state.current.loop));
  }, [timeline, beat, loopQuarters]);

  // Per-note intonation samples for the current pass.
  const samples = useRef(new Map<string, number[]>());
  const judged = useRef(new Set<string>());

  const finishNote = useCallback((id: string) => {
    if (judged.current.has(id)) return;
    judged.current.add(id);
    const values = samples.current.get(id);
    samples.current.delete(id);
    if (!values || values.length < MIN_SAMPLES) return;
    const cents = Math.round(median(values));
    setIntonation((prev) => ({ ...prev, [id]: cents }));
  }, []);

  // Animation loop: cursor, live pitch, intonation sampling.
  useEffect(() => {
    if (!playing && !listening) return;
    let frame = 0;
    let lastLive = 0;
    const tick = () => {
      const { timeline: tl, onFrame: draw } = state.current;
      const engine = engineRef.current;
      const q = engine && playing ? engine.position() : -1;
      const active = tl && q >= 0 ? notesAt(tl, q) : [];
      if (playing) draw(q, active);

      const judge = judgeRef.current;
      if (playing && judge) {
        const { bpm: tempo, player: wanted } = state.current;
        let changed = false;
        if (judge.hands !== wanted) {
          judge.setHands(wanted, q);
          changed = true;
        }
        if (judge.advance(q - KEY_LATENCY_SECONDS * (tempo / 60), tempo)) changed = true;
        if (changed) setKeyResults(judge.results());
      }

      const listener = listenerRef.current;
      if (listening && listener) {
        const sample = listener.read();
        if (sample.time - lastLive > LIVE_UPDATE_MS) {
          lastLive = sample.time;
          setLive(sample.midi == null ? null : { note: Math.round(sample.midi), cents: Math.round((sample.midi - Math.round(sample.midi)) * 100) });
        }
        if (playing && tl) {
          for (const n of active) {
            const span = n.end - n.start;
            const progress = (q - n.start) / span;
            if (sample.midi != null && progress >= JUDGE_FROM && progress <= JUDGE_TO) {
              const cents = (sample.midi - n.midi) * 100;
              if (Math.abs(cents) < 150) {
                const list = samples.current.get(n.id) ?? [];
                list.push(cents);
                samples.current.set(n.id, list);
              }
            }
          }
          for (const [id] of samples.current) {
            const note = tl.notes.find((n) => n.id === id);
            if (note && q >= note.end) finishNote(id);
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, listening, finishNote]);

  const ensureEngine = useCallback(async () => {
    if (engineRef.current) return engineRef.current;
    const engine = new PracticeEngine();
    await engine.init(instrument);
    engine.onEnd(() => {
      setPlaying(false);
      samples.current.forEach((_, id) => finishNote(id));
      const judge = judgeRef.current;
      if (judge) {
        judge.finish();
        setKeyResults(judge.results());
      }
    });
    engine.onCount(setCount);
    engine.onLoop(() => {
      samples.current.forEach((_, id) => finishNote(id));
      judged.current.clear();
      const judge = judgeRef.current;
      if (judge) {
        judge.loop();
        setKeyResults(judge.results());
      }
      setRepetitions((r) => r + 1);
      const { trainer: tr, bpm: current } = state.current;
      if (tr.enabled && current < tr.target) setBpmState(Math.min(tr.target, current + tr.step));
    });
    engineRef.current = engine;
    return engine;
  }, [finishNote, instrument]);

  const play = useCallback(async () => {
    const engine = await ensureEngine();
    const { timeline: tl, loop: range, bpm: current } = state.current;
    if (!tl) return;
    const sig = signature(tl);
    if (sig !== loadedSignature.current) {
      loadedSignature.current = sig;
      engine.load(tl, beat);
    }
    engine.setBpm(current);
    engine.setOptions({ metronome, reference, hands });
    const quarters = loopQuarters(range);
    engine.setLoop(quarters);
    judged.current.clear();
    // Starting from stop judges the keys from nothing; resuming from a pause carries on.
    if (!engine.paused) {
      const { keys: judging, player: playerHand } = state.current;
      const simulated = process.env.NODE_ENV === "development" && !!(window as KeyTestWindow).__simulateKeys;
      const judge = instrument === "piano" && (judging.enabled || simulated) ? new KeyJudge(tl.notes, playerHand, judging.tied) : null;
      judge?.begin(quarters?.start ?? 0, quarters?.end, !!quarters);
      judgeRef.current = judge;
      setKeyResults(null);
    }
    engine.play(quarters?.start ?? 0, countIn);
    setPlaying(true);
  }, [ensureEngine, beat, metronome, reference, hands, countIn, loopQuarters, instrument]);

  const pause = useCallback(() => {
    engineRef.current?.pause();
    setPlaying(false);
    // Pausing during the count-in cancels the start, so the cursor goes back too.
    if (!engineRef.current?.paused) state.current.onFrame(-1, []);
  }, []);

  const stop = useCallback(() => {
    engineRef.current?.stop();
    setPlaying(false);
    setRepetitions(0);
    state.current.onFrame(-1, []);
  }, []);

  const setLoop = useCallback((range: LoopRange | null) => {
    setLoopState(range);
    setRepetitions(0);
  }, []);

  const toggleListening = useCallback(async () => {
    if (listenerRef.current) {
      listenerRef.current.stop();
      listenerRef.current = null;
      setListening(false);
      setLive(null);
      return;
    }
    const listener = new PitchListener();
    const error = await listener.start();
    setMicError(error);
    if (error) return;
    listenerRef.current = listener;
    setListening(true);
    // The reference violin would be heard by the microphone; let the player choose to bring it back.
    setReference(false);
  }, []);

  useEffect(
    () => () => {
      engineRef.current?.dispose();
      listenerRef.current?.stop();
    },
    []
  );

  const clearIntonation = useCallback(() => setIntonation({}), []);

  /** A key went down on the MIDI keyboard. Only counts while the score is playing (or being counted in). */
  const keyDown = useCallback((midi: number) => {
    const judge = judgeRef.current;
    const engine = engineRef.current;
    const { playing: running, bpm: tempo } = state.current;
    if (!judge || !engine || !running) return;
    const q = engine.inputPosition() - KEY_LATENCY_SECONDS * (tempo / 60);
    if (judge.noteOn(midi, q, tempo)) setKeyResults(judge.results());
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || instrument !== "piano") return;
    const w = window as KeyTestWindow;
    w.__pressKey = keyDown;
    return () => {
      delete w.__pressKey;
    };
  }, [instrument, keyDown]);

  return {
    playing,
    play,
    pause,
    stop,
    bpm: effectiveBpm,
    setBpm: setBpmState,
    loop,
    setLoop,
    metronome,
    setMetronome,
    reference,
    setReference,
    hands,
    setHands,
    countIn,
    setCountIn,
    count,
    trainer,
    setTrainer,
    repetitions,
    listening,
    toggleListening,
    micError,
    live,
    intonation,
    clearIntonation,
    keyResults,
    keyDown,
  };
}
