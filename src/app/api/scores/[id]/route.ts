import { NextResponse } from "next/server";
import { scores } from "@/lib/scores/repository";
import { annotations } from "@/lib/annotations/repository";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await scores.remove(id);
    await annotations.remove(id).catch(() => {});
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
