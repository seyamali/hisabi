import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IEntry extends Document {
  userId: Types.ObjectId;
  personId: Types.ObjectId;
  gave: number;
  received: number;
  note?: string;
  date: Date;
  dueDate?: Date;
  migrationLoanId?: Types.ObjectId;
  migrationRepaymentId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const entrySchema = new Schema<IEntry>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, index: true },
    gave: { type: Number, default: 0, min: 0 },
    received: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, default: '' },
    date: { type: Date, default: Date.now },
    dueDate: { type: Date },
    migrationLoanId: { type: Schema.Types.ObjectId },
    migrationRepaymentId: { type: Schema.Types.ObjectId },
  },
  { timestamps: true },
);

entrySchema.index({ userId: 1, personId: 1, date: -1 });

export const EntryModel = mongoose.model<IEntry>('Entry', entrySchema);
