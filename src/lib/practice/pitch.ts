/**
 * Microphone pitch detection (McLeod pitch method via `pitchy`).
 * Browser processing (echo cancellation, noise suppression, auto gain) is turned
 * off because it distorts sustained instrumental tones.
 */
import { PitchDetector } from "pitchy";

export interface PitchSample {
  /** Hz, or null when nothing clear is being played. */
  frequency: number | null;
  /** Fractional MIDI number of the detected pitch. */
  midi: number | null;
  clarity: number;
  time: number;
}

const FFT_SIZE = 4096;
const MIN_CLARITY = 0.9;
const MIN_HZ = 180; // just below the violin's open G (196 Hz)
const MAX_HZ = 3600;

export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

export type MicError = "unsupported" | "denied" | "failed";

export class PitchListener {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private detector = PitchDetector.forFloat32Array(FFT_SIZE);
  private buffer = new Float32Array(FFT_SIZE);

  static supported() {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  }

  async start(): Promise<MicError | null> {
    if (!PitchListener.supported()) return "unsupported";
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "failed";
    }
    this.context = new AudioContext();
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.context.createMediaStreamSource(this.stream).connect(this.analyser);
    this.detector.minVolumeDecibels = -45;
    return null;
  }

  /** Read the most recent pitch; cheap enough to call every animation frame. */
  read(): PitchSample {
    const time = performance.now();
    if (!this.analyser || !this.context) return { frequency: null, midi: null, clarity: 0, time };
    this.analyser.getFloatTimeDomainData(this.buffer);
    const [frequency, clarity] = this.detector.findPitch(this.buffer, this.context.sampleRate);
    if (clarity < MIN_CLARITY || frequency < MIN_HZ || frequency > MAX_HZ) {
      return { frequency: null, midi: null, clarity, time };
    }
    return { frequency, midi: hzToMidi(frequency), clarity, time };
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.context?.close();
    this.stream = null;
    this.context = null;
    this.analyser = null;
  }
}

/** Median of a list of numbers (robust against attack transients and octave slips). */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
