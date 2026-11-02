import mongoose, { Schema } from "mongoose";

export interface IAnnotation {
  scoreId: string;
  doc: unknown;
  updatedAt: Date;
}

const AnnotationSchema = new Schema<IAnnotation>({
  scoreId: { type: String, required: true, unique: true },
  doc: { type: Schema.Types.Mixed, required: true },
  updatedAt: { type: Date, default: Date.now },
});

export default (mongoose.models.Annotation as mongoose.Model<IAnnotation>) ||
  mongoose.model<IAnnotation>("Annotation", AnnotationSchema);
