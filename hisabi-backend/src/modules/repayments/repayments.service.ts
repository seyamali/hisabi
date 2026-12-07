import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { LoanModel } from '../loans/loan.model.js';
import { deriveLoanStatus } from '../loans/loans.service.js';
import { RepaymentModel } from './repayment.model.js';
import type { CreateRepaymentInput } from './repayments.schema.js';

export async function listRepaymentsForLoan(userId: string, loanId: string) {
  const loan = await LoanModel.findOne({ _id: loanId, userId });
  if (!loan) {
    throw new AppError(404, 'NOT_FOUND', 'Loan not found');
  }

  const repayments = await RepaymentModel.find({ loanId: loan._id, userId })
    .sort({ paymentDate: -1, createdAt: -1 });

  return repayments.map((r) => ({
    id: String(r._id),
    loanId: String(r.loanId),
    amount: r.amount,
    paymentDate: r.paymentDate.toISOString(),
    paymentMethod: r.paymentMethod,
    ...(r.note !== undefined ? { note: r.note } : {}),
    attachments: r.attachments,
    voided: r.voided,
    ...(r.voidedAt ? { voidedAt: r.voidedAt.toISOString() } : {}),
    ...(r.voidReason !== undefined ? { voidReason: r.voidReason } : {}),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addRepayment(
  userId: string,
  loanId: string,
  input: CreateRepaymentInput,
) {
  const session = await mongoose.startSession();
  try {
    let createdId = '';
    let newStatus = 'ACTIVE';

    await session.withTransaction(async () => {
      const loan = await LoanModel.findOne({ _id: loanId, userId }).session(session);
      if (!loan) {
        throw new AppError(404, 'NOT_FOUND', 'Loan not found');
      }

      if (loan.status === 'CANCELLED' || loan.status === 'PAID') {
        throw new AppError(
          422,
          'BUSINESS_RULE',
          `Cannot add repayment to a ${loan.status.toLowerCase()} loan`,
        );
      }

      const existing = await RepaymentModel.find({
        loanId: loan._id,
        userId,
        voided: false,
      }).session(session);

      const repaidSoFar = existing.reduce((sum, r) => sum + r.amount, 0);
      const outstanding = Math.max(loan.amount - repaidSoFar, 0);

      if (input.amount > outstanding) {
        throw new AppError(
          422,
          'OVERPAYMENT',
          `Repayment exceeds remaining balance (${outstanding} paisa)`,
          [{ field: 'amount', message: 'Exceeds outstanding amount' }],
        );
      }

      const [created] = await RepaymentModel.create(
        [
          {
            userId: new mongoose.Types.ObjectId(userId),
            loanId: loan._id,
            amount: input.amount,
            paymentDate: new Date(input.paymentDate),
            paymentMethod: input.paymentMethod,
            ...(input.note ? { note: input.note } : {}),
          },
        ],
        { session },
      );

      if (!created) {
        throw new AppError(500, 'INTERNAL', 'Failed to create repayment');
      }

      const updatedRepaid = repaidSoFar + input.amount;
      loan.status = deriveLoanStatus(loan.amount, updatedRepaid);
      await loan.save({ session });

      createdId = String(created._id);
      newStatus = loan.status;
    });

    const repayment = await RepaymentModel.findById(createdId);
    return {
      repayment: repayment
        ? {
            id: String(repayment._id),
            loanId: String(repayment.loanId),
            amount: repayment.amount,
            paymentDate: repayment.paymentDate.toISOString(),
            paymentMethod: repayment.paymentMethod,
            ...(repayment.note !== undefined ? { note: repayment.note } : {}),
            attachments: repayment.attachments,
            voided: repayment.voided,
            createdAt: repayment.createdAt.toISOString(),
          }
        : null,
      loanStatus: newStatus,
    };
  } finally {
    await session.endSession();
  }
}

export async function voidRepayment(
  userId: string,
  repaymentId: string,
  reason?: string,
) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const repayment = await RepaymentModel.findOne({ _id: repaymentId, userId }).session(
        session,
      );
      if (!repayment) {
        throw new AppError(404, 'NOT_FOUND', 'Repayment not found');
      }

      if (repayment.voided) {
        throw new AppError(422, 'BUSINESS_RULE', 'Repayment is already voided');
      }

      const loan = await LoanModel.findOne({ _id: repayment.loanId, userId }).session(session);
      if (!loan) {
        throw new AppError(404, 'NOT_FOUND', 'Loan not found');
      }

      repayment.voided = true;
      repayment.voidedAt = new Date();
      if (reason) repayment.voidReason = reason;
      await repayment.save({ session });

      const remainingRepayments = await RepaymentModel.find({
        loanId: loan._id,
        userId,
        voided: false,
      }).session(session);

      const totalRepaid = remainingRepayments.reduce((sum, r) => sum + r.amount, 0);
      if (loan.status !== 'CANCELLED') {
        loan.status = deriveLoanStatus(loan.amount, totalRepaid);
        await loan.save({ session });
      }
    });
  } finally {
    await session.endSession();
  }
}

export async function deleteRepayment(userId: string, repaymentId: string): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const repayment = await RepaymentModel.findOne({ _id: repaymentId, userId }).session(
        session,
      );
      if (!repayment) {
        throw new AppError(404, 'NOT_FOUND', 'Repayment not found');
      }

      const loan = await LoanModel.findOne({ _id: repayment.loanId, userId }).session(session);
      if (!loan) {
        throw new AppError(404, 'NOT_FOUND', 'Loan not found');
      }

      await repayment.deleteOne({ session });

      if (loan.status !== 'CANCELLED') {
        const remainingRepayments = await RepaymentModel.find({
          loanId: loan._id,
          userId,
          voided: false,
        }).session(session);
        const totalRepaid = remainingRepayments.reduce((sum, item) => sum + item.amount, 0);
        loan.status = deriveLoanStatus(loan.amount, totalRepaid);
        await loan.save({ session });
      }
    });
  } finally {
    await session.endSession();
  }
}
