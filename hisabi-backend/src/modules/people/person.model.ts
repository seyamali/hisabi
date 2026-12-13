import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPerson extends Document {
  userId: Types.ObjectId;
  name: string;
  phone?: string;
  type: 'CUSTOMER' | 'SUPPLIER';
  notes?: string;
  balance: number;
  dueDate?: Date;
  archivedAt?: Date;
  lastEntryAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const personSchema = new Schema<IPerson>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String },
    type: { type: String, enum: ['CUSTOMER', 'SUPPLIER'], default: 'CUSTOMER' },
    notes: { type: String, trim: true },
    balance: { type: Number, default: 0 },
    dueDate: { type: Date },
    archivedAt: { type: Date },
    lastEntryAt: { type: Date },
  },
  { timestamps: true },
);

personSchema.index({ userId: 1, archivedAt: 1, name: 1 });
personSchema.index({ userId: 1, balance: 1 });
personSchema.index({ userId: 1, dueDate: 1 });

export const PersonModel = mongoose.model<IPerson>('Person', personSchema);
