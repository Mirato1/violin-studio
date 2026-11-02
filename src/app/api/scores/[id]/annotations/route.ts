import { NextResponse } from "next/server";
import { annotations } from "@/lib/annotations/repository";
import { sanitizeAnnotations } from "@/lib/annotations/types";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BODY_BYTES = 4 * 1024 * 1024;

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    return NextResponse.json(await annotations.get(id));
  } catch {
    return NextResponse.json({ error: "not_available" }, { status: 400 });
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    await annotations.save(id, sanitizeAnnotations(body));
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
