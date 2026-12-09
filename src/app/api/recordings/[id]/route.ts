import { NextResponse } from "next/server";
import { recordings } from "@/lib/recordings/repository";

type Context = { params: Promise<{ id: string }> };

/** Parse a single `bytes=a-b` range against a file size. `null` = unsatisfiable, `undefined` = send it all. */
function parseRange(header: string | null, size: number): { start: number; end: number } | null | undefined {
  if (!header) return undefined;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several ranges or another unit: answer with the whole file, as the spec allows.
  if (!m || (m[1] === "" && m[2] === "")) return undefined;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    return suffix > 0 ? { start: Math.max(0, size - suffix), end: size - 1 } : null;
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start < size && start <= end ? { start, end } : null;
}

/** The audio of one take. Supports byte ranges, which browsers need to seek (Safari to play at all). */
export async function GET(req: Request, { params }: Context) {
  const { id } = await params;
  try {
    const take = await recordings.get(id);
    if (!take) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const headers = new Headers({
      "Content-Type": take.mime,
      "Accept-Ranges": "bytes",
      // A take never changes once saved.
      "Cache-Control": "private, max-age=31536000, immutable",
    });
    const range = parseRange(req.headers.get("range"), take.bytes);
    if (range === null) {
      headers.set("Content-Range", `bytes */${take.bytes}`);
      return new Response(null, { status: 416, headers });
    }
    const { start, end } = range ?? { start: 0, end: take.bytes - 1 };
    headers.set("Content-Length", String(end - start + 1));
    if (range) headers.set("Content-Range", `bytes ${start}-${end}/${take.bytes}`);
    return new Response(await recordings.stream(take, start, end), { status: range ? 206 : 200, headers });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

export async function DELETE(_req: Request, { params }: Context) {
  const { id } = await params;
  try {
    await recordings.remove(id);
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
