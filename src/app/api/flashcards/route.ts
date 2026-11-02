import { NextResponse } from "next/server";
import { flashcardProgress, sanitizeProgress } from "@/lib/flashcards/repository";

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
