/** A recorded take of a score: the metadata; the audio is fetched from `/api/recordings/<id>`. */
export interface Take {
  id: string;
  scoreId: string;
  /** ISO date the take was saved. */
  createdAt: string;
  seconds: number;
  /** Practice tempo when the take was made (quarter = n), or null. */
  bpm: number | null;
  /** Container type, e.g. "audio/webm". */
  mime: string;
  bytes: number;
}

export interface NewTake {
  scoreId: string;
  seconds: number;
  bpm: number | null;
  mime: string;
}

/** Longest take the recorder makes. */
export const MAX_TAKE_SECONDS = 10 * 60;
export const MAX_TAKE_BYTES = 25 * 1024 * 1024;

/** Same shape the annotations use: catalog slugs and uploaded score ids. */
export const SAFE_SCORE_ID = /^[a-z0-9-]{3,80}$/;
/** A UUID (files) or an ObjectId (MongoDB). */
export const SAFE_TAKE_ID = /^[a-f0-9-]{24,36}$/;

/** Containers MediaRecorder produces, with the extension used by the file backend. */
const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

/** "audio/webm;codecs=opus" → "audio/webm"; null when it is not an audio type we store. */
export function sanitizeMime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const base = value.split(";")[0].trim().toLowerCase();
  // Some browsers label audio-only recordings with the video container type.
  const audio = base === "video/webm" ? "audio/webm" : base === "video/mp4" ? "audio/mp4" : base;
  return audio in EXTENSIONS ? audio : null;
}

export const extensionFor = (mime: string) => EXTENSIONS[mime] ?? "bin";

export function sanitizeSeconds(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(MAX_TAKE_SECONDS + 60, Math.round(n * 10) / 10);
}

export function sanitizeBpm(value: unknown): number | null {
  const n = Number(value);
  if (value == null || value === "" || !Number.isFinite(n)) return null;
  const bpm = Math.round(n);
  return bpm >= 20 && bpm <= 300 ? bpm : null;
}

export function sanitizeTake(input: unknown): Take | null {
  if (!input || typeof input !== "object") return null;
  const t = input as Record<string, unknown>;
  const mime = sanitizeMime(t.mime);
  const created = typeof t.createdAt === "string" ? Date.parse(t.createdAt) : NaN;
  const bytes = Number(t.bytes);
  if (typeof t.id !== "string" || !SAFE_TAKE_ID.test(t.id)) return null;
  if (typeof t.scoreId !== "string" || !SAFE_SCORE_ID.test(t.scoreId)) return null;
  if (!mime || Number.isNaN(created) || !Number.isFinite(bytes) || bytes <= 0) return null;
  return {
    id: t.id,
    scoreId: t.scoreId,
    createdAt: new Date(created).toISOString(),
    seconds: sanitizeSeconds(t.seconds),
    bpm: sanitizeBpm(t.bpm),
    mime,
    bytes,
  };
}
