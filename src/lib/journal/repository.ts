/**
 * Journal storage, a single document (server only).
 * MongoDB when MONGODB_URI is set, a JSON file under `.data` otherwise.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/storage";
import { applyChange, emptyJournal, sanitizeJournal, type JournalDoc } from "./types";

const DATA_DIR = dataDir();
const FILE = path.join(DATA_DIR, "journal.json");
const KEY = "default";

interface JournalBackend {
  get(): Promise<JournalDoc>;
  save(doc: JournalDoc): Promise<void>;
}

const fileBackend: JournalBackend = {
  async get() {
    try {
      return sanitizeJournal(JSON.parse(await readFile(FILE, "utf8")));
    } catch {
      return emptyJournal();
    }
  },
  async save(doc) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(FILE, JSON.stringify(doc));
  },
};

const mongoBackend: JournalBackend = {
  async get() {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Journal } = await import("@/models/Journal");
    await dbConnect();
    const found = await Journal.findOne({ key: KEY }).lean();
    return found ? sanitizeJournal(found.doc) : emptyJournal();
  },
  async save(doc) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Journal } = await import("@/models/Journal");
    await dbConnect();
    await Journal.updateOne({ key: KEY }, { $set: { doc, updatedAt: new Date() } }, { upsert: true });
  },
};

const backend = process.env.MONGODB_URI ? mongoBackend : fileBackend;

// Changes are read-modify-write; run them one at a time so two quick requests don't lose one.
let queue: Promise<unknown> = Promise.resolve();

export const journal = {
  get: () => backend.get(),
  /** Apply one change. Resolves to the new journal, or null when the change is malformed. */
  change(input: unknown): Promise<JournalDoc | null> {
    const run = async () => {
      const next = applyChange(await backend.get(), input);
      if (next) await backend.save(next);
      return next;
    };
    const result = queue.then(run, run);
    queue = result.catch(() => undefined);
    return result;
  },
};
