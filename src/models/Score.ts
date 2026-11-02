import mongoose, { Schema } from "mongoose";

export interface IScore {
  title: string;
  composer: string;
  musicxml: string;
  createdAt: Date;
}

const ScoreSchema = new Schema<IScore>({
  title: { type: String, required: true },
  composer: { type: String, default: "" },
  musicxml: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export default (mongoose.models.Score as mongoose.Model<IScore>) ||
  mongoose.model<IScore>("Score", ScoreSchema);
