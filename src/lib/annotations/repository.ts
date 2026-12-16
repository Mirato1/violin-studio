/**
 * Annotation storage, one document per score (server only).
 * MongoDB when MONGODB_URI is set, JSON files under `.data/annotations` otherwise.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/storage";
import { emptyAnnotations, sanitizeAnnotations, type AnnotationDoc } from "./types";

const SAFE_SCORE_ID = /^[a-z0-9-]{3,80}$/;
const DATA_DIR = dataDir("annotations");

interface AnnotationRepository {
  get(scoreId: string): Promise<AnnotationDoc>;
  save(scoreId: string, doc: AnnotationDoc): Promise<void>;
  remove(scoreId: string): Promise<void>;
}

const fileRepository: AnnotationRepository = {
  async get(scoreId) {
    try {
      return sanitizeAnnotations(JSON.parse(await readFile(path.join(DATA_DIR, `${scoreId}.json`), "utf8")));
    } catch {
      return emptyAnnotations();
    }
  },
  async save(scoreId, doc) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(path.join(DATA_DIR, `${scoreId}.json`), JSON.stringify(doc));
  },
  async remove(scoreId) {
    await rm(path.join(DATA_DIR, `${scoreId}.json`), { force: true });
  },
};

const mongoRepository: AnnotationRepository = {
  async get(scoreId) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Annotation } = await import("@/models/Annotation");
    await dbConnect();
    const found = await Annotation.findOne({ scoreId }).lean();
    return found ? sanitizeAnnotations(found.doc) : emptyAnnotations();
  },
  async save(scoreId, doc) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Annotation } = await import("@/models/Annotation");
    await dbConnect();
    await Annotation.updateOne({ scoreId }, { $set: { doc, updatedAt: new Date() } }, { upsert: true });
  },
  async remove(scoreId) {
    const { default: dbConnect } = await import("@/lib/mongodb");
    const { default: Annotation } = await import("@/models/Annotation");
    await dbConnect();
    await Annotation.deleteOne({ scoreId });
  },
};

const backend = process.env.MONGODB_URI ? mongoRepository : fileRepository;

function assertId(scoreId: string) {
  if (!SAFE_SCORE_ID.test(scoreId)) throw new Error("invalid_score_id");
}

export const annotations: AnnotationRepository = {
  async get(scoreId) {
    assertId(scoreId);
    return backend.get(scoreId);
  },
  async save(scoreId, doc) {
    assertId(scoreId);
    return backend.save(scoreId, sanitizeAnnotations(doc));
  },
  async remove(scoreId) {
    assertId(scoreId);
    return backend.remove(scoreId);
  },
};
