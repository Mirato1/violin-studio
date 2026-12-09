/**
 * The practice journal: what was practised (logged automatically from the score workspace),
 * the milestones ticked off in the plan, and the notes kept about recordings.
 * One document for the single user of the app.
 */

export interface PracticeSession {
  id: string;
  /** ISO timestamp of when the session began. */
  startedAt: string;
  scoreId: string;
  title: string;
  /** Seconds actually spent playing or listening, not time with the page open. */
  seconds: number;
  /** Tempo at the end of the session. */
  bpm: number;
  /** Notes judged by the microphone and how many were in tune, when intonation was on. */
  judged?: number;
  inTune?: number;
}

export type Instrument = "violin" | "piano";

export interface Recording {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  instrument: Instrument;
  piece: string;
  improved: string;
  todo: string;
}

export interface JournalDoc {
  version: 1;
  sessions: PracticeSession[];
  /** Plan milestone id → done. */
  checks: Record<string, boolean>;
  recordings: Recording[];
}

export const emptyJournal = (): JournalDoc => ({ version: 1, sessions: [], checks: {}, recordings: [] });

const ID = /^[a-zA-Z0-9-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SESSIONS = 5000;
const MAX_RECORDINGS = 1000;
const MAX_CHECKS = 200;
/** A single sitting longer than this is a stuck timer, not practice. */
const MAX_SECONDS = 6 * 60 * 60;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const count = (value: unknown, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.round(value))) : 0;

export function sanitizeSession(input: unknown): PracticeSession | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.id !== "string" || !ID.test(raw.id)) return null;
  if (typeof raw.scoreId !== "string" || !ID.test(raw.scoreId)) return null;
  if (typeof raw.startedAt !== "string" || Number.isNaN(Date.parse(raw.startedAt))) return null;
  const seconds = count(raw.seconds, MAX_SECONDS);
  if (seconds <= 0) return null;
  const session: PracticeSession = {
    id: raw.id,
    startedAt: new Date(raw.startedAt).toISOString(),
    scoreId: raw.scoreId,
    title: text(raw.title, 200),
    seconds,
    bpm: count(raw.bpm, 400),
  };
  const judged = count(raw.judged, 100000);
  if (judged > 0) {
    session.judged = judged;
    session.inTune = Math.min(judged, count(raw.inTune, 100000));
  }
  return session;
}

export function sanitizeRecording(input: unknown): Recording | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.id !== "string" || !ID.test(raw.id)) return null;
  if (typeof raw.date !== "string" || !DATE.test(raw.date)) return null;
  const piece = text(raw.piece, 200);
  if (!piece) return null;
  return {
    id: raw.id,
    date: raw.date,
    instrument: raw.instrument === "piano" ? "piano" : "violin",
    piece,
    improved: text(raw.improved, 500),
    todo: text(raw.todo, 500),
  };
}

/** Validate and normalise untrusted JSON into a JournalDoc (drops anything malformed). */
export function sanitizeJournal(input: unknown): JournalDoc {
  const doc = emptyJournal();
  if (!input || typeof input !== "object") return doc;
  const raw = input as Record<string, unknown>;

  if (Array.isArray(raw.sessions)) {
    for (const item of raw.sessions.slice(-MAX_SESSIONS)) {
      const session = sanitizeSession(item);
      if (session) doc.sessions.push(session);
    }
  }
  if (raw.checks && typeof raw.checks === "object") {
    for (const [key, value] of Object.entries(raw.checks as Record<string, unknown>).slice(0, MAX_CHECKS)) {
      if (ID.test(key) && value === true) doc.checks[key] = true;
    }
  }
  if (Array.isArray(raw.recordings)) {
    for (const item of raw.recordings.slice(0, MAX_RECORDINGS)) {
      const recording = sanitizeRecording(item);
      if (recording) doc.recordings.push(recording);
    }
  }
  return doc;
}

/** One change to the journal, applied on the server so two devices don't overwrite each other. */
export type JournalChange =
  | { type: "session"; session: PracticeSession }
  | { type: "removeSession"; id: string }
  | { type: "check"; key: string; done: boolean }
  | { type: "recording"; recording: Recording }
  | { type: "removeRecording"; id: string };

/** Apply a change to a journal. Returns null when the change is malformed. */
export function applyChange(doc: JournalDoc, input: unknown): JournalDoc | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  switch (raw.type) {
    case "session": {
      const session = sanitizeSession(raw.session);
      if (!session) return null;
      // The workspace re-sends a session as it grows; keep the longest version.
      const previous = doc.sessions.find((s) => s.id === session.id);
      if (previous && previous.seconds > session.seconds) return doc;
      return { ...doc, sessions: [...doc.sessions.filter((s) => s.id !== session.id), session].slice(-MAX_SESSIONS) };
    }
    case "removeSession":
      return typeof raw.id === "string" ? { ...doc, sessions: doc.sessions.filter((s) => s.id !== raw.id) } : null;
    case "check": {
      if (typeof raw.key !== "string" || !ID.test(raw.key) || typeof raw.done !== "boolean") return null;
      const checks = { ...doc.checks };
      if (raw.done) checks[raw.key] = true;
      else delete checks[raw.key];
      return { ...doc, checks };
    }
    case "recording": {
      const recording = sanitizeRecording(raw.recording);
      if (!recording) return null;
      return { ...doc, recordings: [recording, ...doc.recordings.filter((r) => r.id !== recording.id)].slice(0, MAX_RECORDINGS) };
    }
    case "removeRecording":
      return typeof raw.id === "string" ? { ...doc, recordings: doc.recordings.filter((r) => r.id !== raw.id) } : null;
    default:
      return null;
  }
}
