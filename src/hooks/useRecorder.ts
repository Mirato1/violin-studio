"use client";

import { useEffect, useRef, useState } from "react";
import type { MicError } from "@/lib/practice/pitch";

export interface RecordedTake {
  blob: Blob;
  seconds: number;
  /** Container the browser actually used, e.g. "audio/webm;codecs=opus". */
  mime: string;
}

/** Opus in WebM where available; MP4 (AAC) is what Safari records. */
const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
/** Shorter than this is a slip of the finger, not a take. */
const MIN_SECONDS = 1;
/** Plenty for a solo violin and keeps a 10-minute take around 9 MB. */
const BITS_PER_SECOND = 128_000;

function pickMime(): string | undefined {
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
}

/**
 * Record the microphone with MediaRecorder. The stream is the recorder's own, opened with the
 * same constraints as the pitch listener (no echo cancellation, noise suppression or auto gain),
 * so recording and intonation feedback can run at the same time.
 *
 * `onTake` receives the finished take, also when recording stops because the cap was reached
 * or the component went away.
 */
export function useRecorder({ maxSeconds, onTake }: { maxSeconds: number; onTake: (take: RecordedTake) => void }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<MicError | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const starting = useRef(false);
  const disposed = useRef(false);
  const latest = useRef(onTake);
  useEffect(() => {
    latest.current = onTake;
  });

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    const active = recorder.current;
    recorder.current = null;
    if (active && active.state !== "inactive") active.stop(); // `onstop` hands the take over
    setRecording(false);
  }

  async function start() {
    if (recorder.current || starting.current) return;
    const supported =
      typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
    if (!supported) {
      setError("unsupported");
      return;
    }

    starting.current = true;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      setError(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "failed");
      return;
    } finally {
      starting.current = false;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (disposed.current) {
      release();
      return;
    }

    let active: MediaRecorder;
    try {
      const mimeType = pickMime();
      active = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: BITS_PER_SECOND });
    } catch {
      release();
      setError("failed");
      return;
    }

    const chunks: Blob[] = [];
    const startedAt = performance.now();
    active.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    active.onstop = () => {
      release();
      const seconds = Math.min(maxSeconds, (performance.now() - startedAt) / 1000);
      const mime = active.mimeType || chunks[0]?.type || "audio/webm";
      const blob = new Blob(chunks, { type: mime });
      if (blob.size > 0 && seconds >= MIN_SECONDS) latest.current({ blob, seconds, mime });
    };
    active.onerror = () => {
      setError("failed");
      stop();
    };

    recorder.current = active;
    // A timeslice makes the browser hand data over as it goes instead of all at the end.
    active.start(1000);
    setError(null);
    setElapsed(0);
    setRecording(true);
    timer.current = setInterval(() => {
      const seconds = (performance.now() - startedAt) / 1000;
      setElapsed(Math.floor(seconds));
      if (seconds >= maxSeconds) stop();
    }, 250);
  }

  // Leaving while recording ends the take (and still hands it over) rather than losing it.
  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      const active = recorder.current;
      recorder.current = null;
      if (active && active.state !== "inactive") active.stop();
    };
  }, []);

  return { recording, elapsed, error, start, stop };
}
