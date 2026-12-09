import mongoose, { Schema } from "mongoose";

/** Metadata of a recorded take; the audio is the GridFS file with the same `_id` (bucket "recordings"). */
export interface IRecording {
  scoreId: string;
  createdAt: Date;
  seconds: number;
  bpm: number | null;
  mime: string;
  bytes: number;
}

const RecordingSchema = new Schema<IRecording>({
  scoreId: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now },
  seconds: { type: Number, required: true },
  bpm: { type: Number, default: null },
  mime: { type: String, required: true },
  bytes: { type: Number, required: true },
});

export default (mongoose.models.Recording as mongoose.Model<IRecording>) ||
  mongoose.model<IRecording>("Recording", RecordingSchema);
