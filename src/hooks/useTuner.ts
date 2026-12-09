"use client";

import { useEffect, useRef, useState } from "react";
import { median, PitchListener, type MicError } from "@/lib/practice/pitch";

/** Readings from this long ago still count towards the smoothed pitch. */
const WINDOW_MS = 220;
const MIN_SAMPLES = 3;
const UI_UPDATE_MS = 90;
/** Keep showing the last note this long after the sound stops. */
const HOLD_MS = 600;
const ANNOUNCE_MS = 1000;

/** Microphone pitch for the tuner: smoothed, throttled, and held briefly through silence. */
export function useTuner() {
  const listenerRef = useRef<PitchListener | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);

  const [listening, setListening] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  /** Smoothed frequency in Hz, or null when nothing is sounding. */
  const [frequency, setFrequency] = useState<number | null>(null);
  /** The same reading, refreshed about once a second, for screen readers. */
  const [announced, setAnnounced] = useState<number | null>(null);

  useEffect(() => {
    if (!listening) return;
    let frame = 0;
    let lastUi = 0;
    let lastAnnounce = 0;
    let lastHeard = 0;
    let shown: number | null = null;
    const recent: { hz: number; time: number }[] = [];

    const tick = () => {
      const listener = listenerRef.current;
      if (listener) {
        const sample = listener.read();
        if (sample.frequency != null) {
          recent.push({ hz: sample.frequency, time: sample.time });
          lastHeard = sample.time;
        }
        while (recent.length && sample.time - recent[0].time > WINDOW_MS) recent.shift();

        if (sample.time - lastUi >= UI_UPDATE_MS) {
          lastUi = sample.time;
          if (recent.length >= MIN_SAMPLES) shown = median(recent.map((r) => r.hz));
          else if (sample.time - lastHeard > HOLD_MS) shown = null;
          setFrequency(shown);
          if (sample.time - lastAnnounce >= ANNOUNCE_MS) {
            lastAnnounce = sample.time;
            setAnnounced(shown);
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [listening]);

  const toggle = async () => {
    if (starting.current) return;
    if (listenerRef.current) {
      listenerRef.current.stop();
      listenerRef.current = null;
      setListening(false);
      setFrequency(null);
      setAnnounced(null);
      return;
    }
    starting.current = true;
    const listener = new PitchListener();
    const micError = await listener.start();
    starting.current = false;
    if (!mounted.current) {
      listener.stop();
      return;
    }
    setError(micError);
    if (micError) return;
    listenerRef.current = listener;
    setListening(true);
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      listenerRef.current?.stop();
      listenerRef.current = null;
    };
  }, []);

  return { listening, error, frequency, announced, toggle };
}
