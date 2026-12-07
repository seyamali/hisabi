import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type VerificationTokenType = 'EMAIL_VERIFY' | 'PASSWORD_RESET';

export interface IVerificationToken extends Document {
  userId: Types.ObjectId;
  type: VerificationTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
}

const verificationTokenSchema = new Schema<IVerificationToken>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['EMAIL_VERIFY', 'PASSWORD_RESET'], required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: { type: Date },
});

export const VerificationTokenModel = mongoose.model<IVerificationToken>(
  'VerificationToken',
  verificationTokenSchema,
);
