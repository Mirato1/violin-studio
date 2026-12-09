import { NextResponse } from "next/server";
import { recordings } from "@/lib/recordings/repository";
import { MAX_TAKE_BYTES, SAFE_SCORE_ID, sanitizeBpm, sanitizeMime, sanitizeSeconds } from "@/lib/recordings/types";

/** The takes of one score, most recent first: `GET /api/recordings?scoreId=…`. */
export async function GET(req: Request) {
  const scoreId = new URL(req.url).searchParams.get("scoreId") ?? "";
  if (!SAFE_SCORE_ID.test(scoreId)) return NextResponse.json({ error: "invalid_score" }, { status: 400 });
  try {
    return NextResponse.json(await recordings.list(scoreId));
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/**
 * Save a take: `POST /api/recordings?scoreId=…&seconds=…&bpm=…` with the audio as the body
 * and its container as the Content-Type.
 */
export async function POST(req: Request) {
  const query = new URL(req.url).searchParams;
  const scoreId = query.get("scoreId") ?? "";
  if (!SAFE_SCORE_ID.test(scoreId)) return NextResponse.json({ error: "invalid_score" }, { status: 400 });

  const mime = sanitizeMime(req.headers.get("content-type"));
  if (!mime) return NextResponse.json({ error: "unsupported_type" }, { status: 415 });

  // Refuse early when the size is announced; the bytes actually received are checked below.
  if (Number(req.headers.get("content-length")) > MAX_TAKE_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }

  let audio: Buffer;
  try {
    audio = await readCapped(req, MAX_TAKE_BYTES);
  } catch (e) {
    const tooLarge = e instanceof Error && e.message === "too_large";
    return NextResponse.json({ error: tooLarge ? "too_large" : "invalid_body" }, { status: tooLarge ? 413 : 400 });
  }
  if (audio.byteLength === 0) return NextResponse.json({ error: "empty" }, { status: 400 });

  try {
    const take = await recordings.create(
      { scoreId, seconds: sanitizeSeconds(query.get("seconds")), bpm: sanitizeBpm(query.get("bpm")), mime },
      audio
    );
    return NextResponse.json(take, { status: 201 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** Read the body without ever holding more than `limit` bytes. */
async function readCapped(req: Request, limit: number): Promise<Buffer> {
  if (!req.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new Error("too_large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
