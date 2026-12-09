import mongoose, { Schema } from "mongoose";

export interface IJournal {
  key: string;
  doc: unknown;
  updatedAt: Date;
}

const JournalSchema = new Schema<IJournal>({
  key: { type: String, required: true, unique: true },
  doc: { type: Schema.Types.Mixed, required: true },
  updatedAt: { type: Date, default: Date.now },
});

export default (mongoose.models.Journal as mongoose.Model<IJournal>) || mongoose.model<IJournal>("Journal", JournalSchema);
