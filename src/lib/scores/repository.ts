/**
 * Storage for the user's uploaded scores (server only).
 *
 * Uses MongoDB when MONGODB_URI is set; otherwise JSON files under `.data/scores`,
 * which is enough for a single-user install and needs no setup.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/storage";

export interface ScoreSummary {
  id: string;
  title: string;
  composer: string;
  createdAt: string;
}

export interface StoredScore extends ScoreSummary {
  musicxml: string;
}

export interface NewScore {
  title: string;
  composer: string;
  musicxml: string;
}

interface ScoreRepository {
  list(): Promise<ScoreSummary[]>;
  get(id: string): Promise<StoredScore | null>;
  create(score: NewScore): Promise<ScoreSummary>;
  remove(id: string): Promise<void>;
}

// ── File system ─────────────────────────────────────────────────────────────

const DATA_DIR = dataDir("scores");
const SAFE_ID = /^[a-z0-9-]{8,64}$/;

const fileRepository: ScoreRepository = {
  async list() {
    let files: string[];
    try {
      files = await readdir(DATA_DIR);
    } catch {
      return [];
    }
    const scores = await Promise.all(
      files
        .filter((f) => f.endsWith(".json"))
        .map(async (f) => {
          const { musicxml: _omit, ...summary } = JSON.parse(
            await readFile(path.join(DATA_DIR, f), "utf8")
          ) as StoredScore;
          void _omit;
          return summary;
        })
    );
    return scores.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async get(id) {
    if (!SAFE_ID.test(id)) return null;
    try {
      return JSON.parse(await readFile(path.join(DATA_DIR, `${id}.json`), "utf8")) as StoredScore;
    } catch {
      return null;
    }
  },

  async create(score) {
    await mkdir(DATA_DIR, { recursive: true });
    const stored: StoredScore = { id: randomUUID(), createdAt: new Date().toISOString(), ...score };
    await writeFile(path.join(DATA_DIR, `${stored.id}.json`), JSON.stringify(stored));
    const { musicxml: _omit, ...summary } = stored;
    void _omit;
    return summary;
  },

  async remove(id) {
    if (!SAFE_ID.test(id)) return;
    await rm(path.join(DATA_DIR, `${id}.json`), { force: true });
  },
};

// ── MongoDB ─────────────────────────────────────────────────────────────────

const mongoRepository: ScoreRepository = {
  async list() {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Score } = await import("@/models/Score");
    await dbConnect();
    const docs = await Score.find({}, { musicxml: 0 }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({
      id: String(d._id),
      title: d.title,
      composer: d.composer,
      createdAt: new Date(d.createdAt).toISOString(),
    }));
  },

  async get(id) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Score } = await import("@/models/Score");
    const { isValidObjectId } = await import("mongoose");
    if (!isValidObjectId(id)) return null;
    await dbConnect();
    const d = await Score.findById(id).lean();
    if (!d) return null;
    return {
      id: String(d._id),
      title: d.title,
      composer: d.composer,
      createdAt: new Date(d.createdAt).toISOString(),
      musicxml: d.musicxml,
    };
  },

  async create(score) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Score } = await import("@/models/Score");
    await dbConnect();
    const d = await Score.create(score);
    return {
      id: String(d._id),
      title: d.title,
      composer: d.composer,
      createdAt: d.createdAt.toISOString(),
    };
  },

  async remove(id) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Score } = await import("@/models/Score");
    const { isValidObjectId } = await import("mongoose");
    if (!isValidObjectId(id)) return;
    await dbConnect();
    await Score.findByIdAndDelete(id);
  },
};

export const scores: ScoreRepository = process.env.MONGODB_URI ? mongoRepository : fileRepository;
