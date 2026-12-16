/**
 * Storage for recorded takes (server only).
 *
 * MongoDB when MONGODB_URI is set: metadata in the `Recording` model, audio in GridFS
 * (bucket "recordings", file id = take id). Otherwise files under `.data/recordings`:
 * `<id>.json` with the metadata next to `<id>.<ext>` with the audio.
 */
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/storage";
import { Readable } from "node:stream";
import {
  extensionFor,
  MAX_TAKE_BYTES,
  SAFE_SCORE_ID,
  SAFE_TAKE_ID,
  sanitizeBpm,
  sanitizeMime,
  sanitizeSeconds,
  sanitizeTake,
  type NewTake,
  type Take,
} from "./types";

type AudioStream = ReadableStream<Uint8Array>;

interface RecordingRepository {
  /** Takes of a score, most recent first. */
  list(scoreId: string): Promise<Take[]>;
  get(id: string): Promise<Take | null>;
  create(take: NewTake, audio: Buffer): Promise<Take>;
  /** Bytes `start`–`end` (inclusive) of a take's audio. */
  stream(take: Take, start: number, end: number): Promise<AudioStream>;
  remove(id: string): Promise<void>;
  removeForScore(scoreId: string): Promise<void>;
}

const toWeb = (stream: Readable) => Readable.toWeb(stream) as unknown as AudioStream;
const newestFirst = (a: Take, b: Take) => b.createdAt.localeCompare(a.createdAt);

// ── File system ─────────────────────────────────────────────────────────────

const DATA_DIR = dataDir("recordings");
const metaPath = (id: string) => path.join(DATA_DIR, `${id}.json`);
const audioPath = (take: Pick<Take, "id" | "mime">) => path.join(DATA_DIR, `${take.id}.${extensionFor(take.mime)}`);

async function readMeta(id: string): Promise<Take | null> {
  try {
    const take = sanitizeTake(JSON.parse(await readFile(metaPath(id), "utf8")));
    return take?.id === id ? take : null;
  } catch {
    return null;
  }
}

async function allFileTakes(): Promise<Take[]> {
  let files: string[];
  try {
    files = await readdir(DATA_DIR);
  } catch {
    return [];
  }
  const ids = files
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .filter((id) => SAFE_TAKE_ID.test(id));
  return (await Promise.all(ids.map(readMeta))).filter((t): t is Take => t != null);
}

const fileRepository: RecordingRepository = {
  async list(scoreId) {
    return (await allFileTakes()).filter((t) => t.scoreId === scoreId).sort(newestFirst);
  },

  get: readMeta,

  async create(input, audio) {
    await mkdir(DATA_DIR, { recursive: true });
    const take: Take = { id: randomUUID(), createdAt: new Date().toISOString(), ...input, bytes: audio.byteLength };
    // Audio first: a take is only listed once its metadata exists.
    await writeFile(audioPath(take), audio);
    await writeFile(metaPath(take.id), JSON.stringify(take));
    return take;
  },

  async stream(take, start, end) {
    return toWeb(createReadStream(audioPath(take), { start, end }));
  },

  async remove(id) {
    const take = await readMeta(id);
    await rm(metaPath(id), { force: true });
    if (take) await rm(audioPath(take), { force: true });
  },

  async removeForScore(scoreId) {
    const takes = (await allFileTakes()).filter((t) => t.scoreId === scoreId);
    await Promise.all(takes.map((t) => fileRepository.remove(t.id)));
  },
};

// ── MongoDB ─────────────────────────────────────────────────────────────────

const BUCKET = "recordings";

async function mongo() {
  const { default: dbConnect } = await import("@/lib/mongodb");
  const { default: Recording } = await import("@/models/Recording");
  const mongoose = await dbConnect();
  const db = mongoose.connection.db;
  if (!db) throw new Error("storage_unavailable");
  // The driver bundled with mongoose, so the bucket and the connection always match.
  const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET });
  return { mongoose, Recording, bucket };
}

interface RecordingRow {
  _id: unknown;
  scoreId: string;
  createdAt: Date;
  seconds: number;
  bpm?: number | null;
  mime: string;
  bytes: number;
}

const fromRow = (d: RecordingRow): Take => ({
  id: String(d._id),
  scoreId: d.scoreId,
  createdAt: new Date(d.createdAt).toISOString(),
  seconds: d.seconds,
  bpm: d.bpm ?? null,
  mime: d.mime,
  bytes: d.bytes,
});

/** GridFS reports a missing file as an error; deleting something already gone is fine here. */
const ignoreMissing = () => undefined;

const mongoRepository: RecordingRepository = {
  async list(scoreId) {
    const { Recording } = await mongo();
    const docs = await Recording.find({ scoreId }).sort({ createdAt: -1 }).lean();
    return docs.map(fromRow);
  },

  async get(id) {
    const { mongoose, Recording } = await mongo();
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Recording.findById(id).lean();
    return doc ? fromRow(doc) : null;
  },

  async create(input, audio) {
    const { mongoose, Recording, bucket } = await mongo();
    const _id = new mongoose.Types.ObjectId();
    await new Promise<void>((resolve, reject) => {
      const upload = bucket.openUploadStream(`${input.scoreId}/${_id}`, {
        id: _id,
        metadata: { scoreId: input.scoreId, mime: input.mime },
      });
      upload.once("error", reject);
      upload.once("finish", () => resolve());
      upload.end(audio);
    });
    try {
      const doc = await Recording.create({ _id, ...input, bytes: audio.byteLength });
      return fromRow(doc.toObject());
    } catch (e) {
      await bucket.delete(_id).catch(ignoreMissing);
      throw e;
    }
  },

  async stream(take, start, end) {
    const { mongoose, bucket } = await mongo();
    // GridFS takes an exclusive end.
    return toWeb(bucket.openDownloadStream(new mongoose.Types.ObjectId(take.id), { start, end: end + 1 }));
  },

  async remove(id) {
    const { mongoose, Recording, bucket } = await mongo();
    if (!mongoose.isValidObjectId(id)) return;
    await Recording.findByIdAndDelete(id);
    await bucket.delete(new mongoose.Types.ObjectId(id)).catch(ignoreMissing);
  },

  async removeForScore(scoreId) {
    const { Recording, bucket } = await mongo();
    const docs = await Recording.find({ scoreId }, { _id: 1 }).lean();
    await Recording.deleteMany({ scoreId });
    await Promise.all(docs.map((d) => bucket.delete(d._id).catch(ignoreMissing)));
  },
};

const backend = process.env.MONGODB_URI ? mongoRepository : fileRepository;

export const recordings: RecordingRepository = {
  async list(scoreId) {
    if (!SAFE_SCORE_ID.test(scoreId)) return [];
    return backend.list(scoreId);
  },

  async get(id) {
    if (!SAFE_TAKE_ID.test(id)) return null;
    return backend.get(id);
  },

  async create(input, audio) {
    const mime = sanitizeMime(input.mime);
    if (!SAFE_SCORE_ID.test(input.scoreId)) throw new Error("invalid_score_id");
    if (!mime) throw new Error("invalid_mime");
    if (audio.byteLength === 0 || audio.byteLength > MAX_TAKE_BYTES) throw new Error("invalid_size");
    return backend.create(
      { scoreId: input.scoreId, seconds: sanitizeSeconds(input.seconds), bpm: sanitizeBpm(input.bpm), mime },
      audio
    );
  },

  async stream(take, start, end) {
    if (!SAFE_TAKE_ID.test(take.id)) throw new Error("invalid_take_id");
    return backend.stream(take, start, end);
  },

  async remove(id) {
    if (!SAFE_TAKE_ID.test(id)) return;
    return backend.remove(id);
  },

  async removeForScore(scoreId) {
    if (!SAFE_SCORE_ID.test(scoreId)) return;
    return backend.removeForScore(scoreId);
  },
};
