import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPerson extends Document {
  userId: Types.ObjectId;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const personSchema = new Schema<IPerson>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String },
    email: { type: String, trim: true, lowercase: true },
    notes: { type: String, trim: true },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

personSchema.index({ userId: 1, archived: 1, name: 1 });

export const PersonModel = mongoose.model<IPerson>('Person', personSchema);
