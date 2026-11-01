import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import FlashcardProgress from "@/models/FlashcardProgress";

const USER_ID = "default-user";

export async function GET() {
  try {
    await dbConnect();
    const progress = await FlashcardProgress.find({ userId: USER_ID }).lean();
    return NextResponse.json(progress);
  } catch {
    // No database configured or reachable: practise without saved progress.
    return NextResponse.json([]);
  }
}

export async function PUT(req: Request) {
  try {
    await dbConnect();
    const { noteId, ...update } = await req.json();

    const result = await FlashcardProgress.findOneAndUpdate(
      { noteId, userId: USER_ID },
      { $set: update },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }
}
