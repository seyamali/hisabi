import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PaymentMethod = 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'OTHER';

export interface IRepaymentAttachment {
  url: string;
  publicId: string;
}

export interface IRepayment extends Document {
  userId: Types.ObjectId;
  loanId: Types.ObjectId;
  amount: number;
  paymentDate: Date;
  paymentMethod: PaymentMethod;
  note?: string;
  attachments: IRepaymentAttachment[];
  voided: boolean;
  voidedAt?: Date;
  voidReason?: string;
  createdAt: Date;
}

const repaymentSchema = new Schema<IRepayment>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  loanId: { type: Schema.Types.ObjectId, ref: 'Loan', required: true, index: true },
  amount: { type: Number, required: true },
  paymentDate: { type: Date, required: true },
  paymentMethod: {
    type: String,
    enum: ['CASH', 'BANK', 'BKASH', 'NAGAD', 'OTHER'],
    required: true,
  },
  note: { type: String, trim: true },
  attachments: [
    {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
  ],
  voided: { type: Boolean, default: false },
  voidedAt: { type: Date },
  voidReason: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

export const RepaymentModel = mongoose.model<IRepayment>('Repayment', repaymentSchema);
