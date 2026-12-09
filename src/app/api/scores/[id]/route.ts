import { NextResponse } from "next/server";
import { scores } from "@/lib/scores/repository";
import { annotations } from "@/lib/annotations/repository";
import { recordings } from "@/lib/recordings/repository";

/** The stored MusicXML of an uploaded score (the theory quizzes read it client-side). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const stored = await scores.get(id);
    if (!stored) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ musicxml: stored.musicxml });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await scores.remove(id);
    await annotations.remove(id).catch(() => {});
    await recordings.removeForScore(id).catch(() => {});
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
