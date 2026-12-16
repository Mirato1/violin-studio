/**
 * Flashcard progress storage (server only): MongoDB when MONGODB_URI is set,
 * otherwise a JSON file in `.data/` so progress survives reloads without setup.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/storage";

export interface StoredProgress {
  noteId: string;
  repetitions: number;
  easeFactor: number;
  interval: number;
  nextReviewDate: string;
  lastReviewDate: string | null;
  totalReviews: number;
  correctReviews: number;
}

const USER_ID = "default-user";
const FILE = dataDir("flashcards.json");
const NOTE_ID = /^[A-G][#b]?\d(-[GDAE])?$/;

async function readFileStore(): Promise<Record<string, StoredProgress>> {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

export function sanitizeProgress(input: Record<string, unknown>): StoredProgress | null {
  const noteId = typeof input.noteId === "string" ? input.noteId : "";
  if (!NOTE_ID.test(noteId)) return null;
  const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
  const date = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
  return {
    noteId,
    repetitions: num(input.repetitions, 0),
    easeFactor: num(input.easeFactor, 2.5),
    interval: num(input.interval, 0),
    nextReviewDate: date(input.nextReviewDate) ?? new Date().toISOString(),
    lastReviewDate: date(input.lastReviewDate),
    totalReviews: num(input.totalReviews, 0),
    correctReviews: num(input.correctReviews, 0),
  };
}

export const isNoteId = (id: unknown): id is string => typeof id === "string" && NOTE_ID.test(id);

/**
 * A note misread somewhere else (reading a piece): due again right away and a little harder from now on.
 * It is not a card review, so the review counts stay as they were.
 */
export function lapseProgress(noteId: string, prev?: StoredProgress): StoredProgress {
  return {
    noteId,
    repetitions: 0,
    easeFactor: Math.max(1.3, (prev?.easeFactor ?? 2.5) - 0.2),
    interval: 0,
    nextReviewDate: new Date().toISOString(),
    lastReviewDate: prev?.lastReviewDate ?? null,
    totalReviews: prev?.totalReviews ?? 0,
    correctReviews: prev?.correctReviews ?? 0,
  };
}

export const flashcardProgress = {
  async list(): Promise<StoredProgress[]> {
    if (!process.env.MONGODB_URI) return Object.values(await readFileStore());
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: FlashcardProgress } = await import("@/models/FlashcardProgress");
    await dbConnect();
    return (await FlashcardProgress.find({ userId: USER_ID }).lean()) as unknown as StoredProgress[];
  },

  async save(progress: StoredProgress): Promise<void> {
    if (!process.env.MONGODB_URI) {
      const store = await readFileStore();
      store[progress.noteId] = progress;
      await mkdir(path.dirname(FILE), { recursive: true });
      await writeFile(FILE, JSON.stringify(store));
      return;
    }
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: FlashcardProgress } = await import("@/models/FlashcardProgress");
    await dbConnect();
    const { noteId, ...update } = progress;
    await FlashcardProgress.findOneAndUpdate({ noteId, userId: USER_ID }, { $set: update }, { upsert: true });
  },
};
