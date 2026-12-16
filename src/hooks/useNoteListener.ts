"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PitchListener, type MicError } from "@/lib/practice/pitch";

export type ListenResult =
  | { kind: "idle" }
  | { kind: "listening"; heard: number | null; cents: number | null }
  | { kind: "correct"; cents: number; elapsedMs: number; attempts: number }
  | { kind: "wrong"; heard: number; cents: number };

/** A pitch must be held this long to count as an answer (filters bow noise and slides). */
const HOLD_MS = 350;

/**
 * Listens through the microphone for a specific note.
 * Reports `correct` once the expected pitch (exact octave, within ±50 cents) is held,
 * or `wrong` when a different note is held.
 *
 * `round` starts a new listening round even when the expected note is the same as before
 * (a repeated note in a melody); `onResult` hears every correct or wrong note as it is decided.
 */
export function useNoteListener(
  expectedMidi: number | null,
  { round, onResult }: { round?: string | number; onResult?: (result: ListenResult) => void } = {}
) {
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });
  const listenerRef = useRef<PitchListener | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  const [result, setResult] = useState<ListenResult>({ kind: "idle" });

  const enable = useCallback(async () => {
    if (listenerRef.current) return true;
    const listener = new PitchListener();
    const err = await listener.start();
    setError(err);
    if (err) return false;
    listenerRef.current = listener;
    setEnabled(true);
    return true;
  }, []);

  const disable = useCallback(() => {
    listenerRef.current?.stop();
    listenerRef.current = null;
    setEnabled(false);
    setResult({ kind: "idle" });
  }, []);

  useEffect(() => () => listenerRef.current?.stop(), []);

  // One listening round per card.
  useEffect(() => {
    if (!enabled || expectedMidi == null) return;
    const startedAt = performance.now();
    let held: { note: number; since: number } | null = null;
    let attempts = 0;
    let lastReported: number | null = null;
    let done = false;
    let frame = 0;

    const tick = () => {
      const listener = listenerRef.current;
      if (!listener || done) return;
      const sample = listener.read();
      const now = sample.time;

      if (sample.midi == null) {
        held = null;
      } else {
        const note = Math.round(sample.midi);
        const cents = Math.round((sample.midi - note) * 100);
        if (!held || held.note !== note) held = { note, since: now };

        if (now - held.since >= HOLD_MS) {
          if (note === expectedMidi) {
            done = true;
            const correct: ListenResult = { kind: "correct", cents, elapsedMs: now - startedAt, attempts };
            setResult(correct);
            onResultRef.current?.(correct);
            return;
          }
          if (lastReported !== note) {
            lastReported = note;
            attempts++;
            const wrong: ListenResult = { kind: "wrong", heard: note, cents };
            setResult(wrong);
            onResultRef.current?.(wrong);
          }
        } else if (lastReported == null) {
          setResult({ kind: "listening", heard: note, cents });
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      setResult({ kind: "idle" });
    };
  }, [enabled, expectedMidi, round]);

  return { enabled, enable, disable, error, result };
}

/**
 * Map a played answer to one of the deck's grades (1 again, 2 hard, 3 good, 5 easy):
 * first try, quick and in tune is "easy"; each wrong note held first lowers it.
 */
export function gradeFromPlay(result: { cents: number; elapsedMs: number; attempts: number }) {
  if (result.attempts >= 2) return 1 as const;
  if (result.attempts === 1) return 2 as const;
  return result.elapsedMs < 4000 && Math.abs(result.cents) <= 15 ? (5 as const) : (3 as const);
}
