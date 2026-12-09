import { NextResponse } from "next/server";
import { journal } from "@/lib/journal/repository";

const MAX_BODY_BYTES = 16 * 1024;

export async function GET() {
  try {
    return NextResponse.json(await journal.get());
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** Apply one change (see `JournalChange`) and return the updated journal. */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    const next = await journal.change(body);
    if (!next) return NextResponse.json({ error: "invalid_change" }, { status: 400 });
    return NextResponse.json(next);
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
