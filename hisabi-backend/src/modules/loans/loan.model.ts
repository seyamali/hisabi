import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type LoanType = 'GIVEN' | 'TAKEN';
export type LoanStatus = 'ACTIVE' | 'PARTIAL' | 'PAID' | 'CANCELLED';

export interface ILoanAttachment {
  url: string;
  publicId: string;
  uploadedAt: Date;
}

export interface ILoan extends Document {
  userId: Types.ObjectId;
  personId: Types.ObjectId;
  type: LoanType;
  amount: number;
  loanDate: Date;
  dueDate?: Date;
  description?: string;
  status: LoanStatus;
  attachments: ILoanAttachment[];
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const loanSchema = new Schema<ILoan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
    type: { type: String, enum: ['GIVEN', 'TAKEN'], required: true },
    amount: { type: Number, required: true },
    loanDate: { type: Date, required: true },
    dueDate: { type: Date },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'PARTIAL', 'PAID', 'CANCELLED'],
      default: 'ACTIVE',
    },
    attachments: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true },
  },
  { timestamps: true },
);

loanSchema.index({ userId: 1, type: 1, status: 1 });
loanSchema.index({ userId: 1, dueDate: 1 });
loanSchema.index({ userId: 1, personId: 1 });

export const LoanModel = mongoose.model<ILoan>('Loan', loanSchema);
