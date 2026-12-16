import { NextResponse } from "next/server";
import { flashcardProgress, isNoteId, lapseProgress, sanitizeProgress } from "@/lib/flashcards/repository";

/** `{ lapse: noteId }`: a note misread while reading a piece comes back to the single-note cards right away. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (!isNoteId(body.lapse)) return NextResponse.json({ error: "invalid_note" }, { status: 400 });
  const noteId = body.lapse;

  try {
    const prev = (await flashcardProgress.list()).find((p) => p.noteId === noteId);
    await flashcardProgress.save(lapseProgress(noteId, prev));
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

export async function GET() {
  try {
    return NextResponse.json(await flashcardProgress.list());
  } catch {
    // Storage unreachable: practise without saved progress.
    return NextResponse.json([]);
  }
}

export async function PUT(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const progress = sanitizeProgress(body);
  if (!progress) return NextResponse.json({ error: "invalid_note" }, { status: 400 });

  try {
    await flashcardProgress.save(progress);
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
