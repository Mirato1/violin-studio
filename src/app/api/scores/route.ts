import { NextResponse } from "next/server";
import { scores } from "@/lib/scores/repository";

const MAX_MUSICXML_BYTES = 8 * 1024 * 1024;

export async function GET() {
  return NextResponse.json(await scores.list());
}

export async function POST(req: Request) {
  let body: { title?: unknown; composer?: unknown; musicxml?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
  const composer = typeof body.composer === "string" ? body.composer.trim().slice(0, 200) : "";
  const musicxml = typeof body.musicxml === "string" ? body.musicxml : "";

  if (!title || !musicxml.includes("<score-partwise")) {
    return NextResponse.json({ error: "invalid_score" }, { status: 400 });
  }
  if (musicxml.length > MAX_MUSICXML_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }

  try {
    const created = await scores.create({ title, composer, musicxml });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
