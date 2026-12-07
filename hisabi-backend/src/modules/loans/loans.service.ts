import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { getDhakaTodayStart } from '../../utils/dates.js';
import { normalizeBdPhone } from '../../utils/phone.js';
import { PersonModel, type IPerson } from '../people/person.model.js';
import { RepaymentModel } from '../repayments/repayment.model.js';
import { LoanModel, type LoanStatus, type LoanType } from './loan.model.js';
import type { CreateLoanInput, ListLoansQuery, UpdateLoanInput } from './loans.schema.js';

export interface LoanItemResponse {
  id: string;
  personId: string;
  person: {
    id: string;
    name: string;
    phone: string;
  };
  type: LoanType;
  amount: number;
  repaidAmount: number;
  outstanding: number;
  loanDate: string;
  dueDate?: string;
  description?: string;
  status: LoanStatus;
  isOverdue: boolean;
  attachments: { url: string; publicId: string; uploadedAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export function deriveLoanStatus(amount: number, repaidAmount: number): LoanStatus {
  const outstanding = Math.max(amount - repaidAmount, 0);
  if (outstanding === 0) return 'PAID';
  if (repaidAmount > 0) return 'PARTIAL';
  return 'ACTIVE';
}

export async function listLoans(userId: string, query: ListLoansQuery) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const todayStart = getDhakaTodayStart();

  const match: Record<string, unknown> = { userId: userObjectId };
  if (query.type) match['type'] = query.type;
  if (query.status) match['status'] = query.status;
  if (query.personId) match['personId'] = new mongoose.Types.ObjectId(query.personId);
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) range['$gte'] = new Date(query.from);
    if (query.to) range['$lte'] = new Date(query.to);
    match['loanDate'] = range;
  }
  if (query.overdue === 'true') {
    match['status'] = { $in: ['ACTIVE', 'PARTIAL'] };
    match['dueDate'] = { $exists: true, $ne: null, $lt: todayStart };
  }

  const sortField = query.sort.startsWith('-') ? query.sort.slice(1) : query.sort;
  const sortDir = query.sort.startsWith('-') ? -1 : 1;
  const skip = (query.page - 1) * query.limit;

  const pipeline: mongoose.PipelineStage[] = [
    { $match: match },
    {
      $lookup: {
        from: 'people',
        localField: 'personId',
        foreignField: '_id',
        as: 'personDoc',
      },
    },
    { $unwind: '$personDoc' },
  ];

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    pipeline.push({
      $match: {
        $or: [{ 'personDoc.name': regex }, { description: regex }],
      },
    });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'repayments',
        let: { loanId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$loanId', '$$loanId'] },
              voided: false,
            },
          },
          { $group: { _id: null, sum: { $sum: '$amount' } } },
        ],
        as: 'repayStats',
      },
    },
    {
      $addFields: {
        repaidAmount: { $ifNull: [{ $arrayElemAt: ['$repayStats.sum', 0] }, 0] },
      },
    },
    { $sort: { [sortField]: sortDir, _id: -1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        total: [{ $count: 'count' }],
      },
    },
  );

  const [result] = await LoanModel.aggregate<{
    items: Array<{
      _id: mongoose.Types.ObjectId;
      personId: mongoose.Types.ObjectId;
      personDoc: { _id: mongoose.Types.ObjectId; name: string; phone: string };
      type: LoanType;
      amount: number;
      repaidAmount: number;
      loanDate: Date;
      dueDate?: Date;
      description?: string;
      status: LoanStatus;
      attachments: { url: string; publicId: string; uploadedAt: Date }[];
      createdAt: Date;
      updatedAt: Date;
    }>;
    total: Array<{ count: number }>;
  }>(pipeline);

  const rawItems = result?.items ?? [];
  const total = result?.total?.[0]?.count ?? 0;

  const items: LoanItemResponse[] = rawItems.map((row) => {
    const outstanding = Math.max(row.amount - row.repaidAmount, 0);
    const isOverdue =
      (row.status === 'ACTIVE' || row.status === 'PARTIAL') &&
      row.dueDate !== undefined &&
      row.dueDate !== null &&
      row.dueDate < todayStart;

    return {
      id: String(row._id),
      personId: String(row.personId),
      person: {
        id: String(row.personDoc._id),
        name: row.personDoc.name,
        phone: row.personDoc.phone,
      },
      type: row.type,
      amount: row.amount,
      repaidAmount: row.repaidAmount,
      outstanding,
      loanDate: row.loanDate.toISOString(),
      ...(row.dueDate ? { dueDate: row.dueDate.toISOString() } : {}),
      ...(row.description !== undefined ? { description: row.description } : {}),
      status: row.status,
      isOverdue,
      attachments: (row.attachments ?? []).map((a) => ({
        url: a.url,
        publicId: a.publicId,
        uploadedAt: new Date(a.uploadedAt).toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  return {
    items,
    page: query.page,
    limit: query.limit,
    total,
  };
}

export async function createLoan(userId: string, input: CreateLoanInput): Promise<LoanItemResponse> {
  const loanDate = new Date(input.loanDate);
  const dueDate = input.dueDate ? new Date(input.dueDate) : undefined;
  if (dueDate && dueDate < loanDate) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Due date must be on or after loan date', [
      { field: 'dueDate', message: 'Due date must be >= loanDate' },
    ]);
  }

  const session = await mongoose.startSession();
  try {
    let createdResponse!: LoanItemResponse;

    await session.withTransaction(async () => {
      let personDoc: IPerson | null = null;
      if (input.newPerson) {
        const phone = input.newPerson.phone?.trim()
          ? normalizeBdPhone(input.newPerson.phone)
          : undefined;
        const [createdPerson] = await PersonModel.create(
          [
            {
              userId: new mongoose.Types.ObjectId(userId),
              name: input.newPerson.name,
              ...(phone ? { phone } : {}),
            },
          ],
          { session },
        );
        personDoc = createdPerson ?? null;
      } else if (input.personId) {
        personDoc = await PersonModel.findOne({ _id: input.personId, userId }).session(session);
      }

      if (!personDoc) {
        throw new AppError(404, 'NOT_FOUND', 'Person not found');
      }

      const [loan] = await LoanModel.create(
        [
          {
            userId: new mongoose.Types.ObjectId(userId),
            personId: personDoc._id,
            type: input.type,
            amount: input.amount,
            loanDate,
            ...(dueDate ? { dueDate } : {}),
            ...(input.description ? { description: input.description } : {}),
            status: 'ACTIVE',
          },
        ],
        { session },
      );

      if (!loan) {
        throw new AppError(500, 'INTERNAL', 'Failed to create loan');
      }

      const todayStart = getDhakaTodayStart();
      const isOverdue = dueDate !== undefined && dueDate < todayStart;

      createdResponse = {
        id: String(loan._id),
        personId: String(personDoc._id),
        person: {
          id: String(personDoc._id),
          name: personDoc.name,
          phone: personDoc.phone ?? '',
        },
        type: loan.type,
        amount: loan.amount,
        repaidAmount: 0,
        outstanding: loan.amount,
        loanDate: loan.loanDate.toISOString(),
        ...(loan.dueDate ? { dueDate: loan.dueDate.toISOString() } : {}),
        ...(loan.description !== undefined ? { description: loan.description } : {}),
        status: loan.status,
        isOverdue,
        attachments: [],
        createdAt: loan.createdAt.toISOString(),
        updatedAt: loan.updatedAt.toISOString(),
      };
    });

    return createdResponse;
  } finally {
    await session.endSession();
  }
}

export async function getLoanDetail(userId: string, loanId: string) {
  const loan = await LoanModel.findOne({ _id: loanId, userId });
  if (!loan) {
    throw new AppError(404, 'NOT_FOUND', 'Loan not found');
  }

  const [person, repayments] = await Promise.all([
    PersonModel.findOne({ _id: loan.personId, userId }),
    RepaymentModel.find({ loanId: loan._id, userId }).sort({ paymentDate: -1, createdAt: -1 }),
  ]);

  if (!person) {
    throw new AppError(404, 'NOT_FOUND', 'Person not found');
  }

  const repaidAmount = repayments
    .filter((r) => !r.voided)
    .reduce((sum, r) => sum + r.amount, 0);
  const outstanding = Math.max(loan.amount - repaidAmount, 0);
  const todayStart = getDhakaTodayStart();
  const isOverdue =
    (loan.status === 'ACTIVE' || loan.status === 'PARTIAL') &&
    loan.dueDate !== undefined &&
    loan.dueDate < todayStart;

  return {
    loan: {
      id: String(loan._id),
      personId: String(person._id),
      person: {
        id: String(person._id),
        name: person.name,
        phone: person.phone,
      },
      type: loan.type,
      amount: loan.amount,
      repaidAmount,
      outstanding,
      loanDate: loan.loanDate.toISOString(),
      ...(loan.dueDate ? { dueDate: loan.dueDate.toISOString() } : {}),
      ...(loan.description !== undefined ? { description: loan.description } : {}),
      status: loan.status,
      isOverdue,
      attachments: loan.attachments.map((a) => ({
        url: a.url,
        publicId: a.publicId,
        uploadedAt: a.uploadedAt.toISOString(),
      })),
      createdAt: loan.createdAt.toISOString(),
      updatedAt: loan.updatedAt.toISOString(),
    },
    repayments: repayments.map((r) => ({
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
    })),
  };
}

export async function updateLoan(userId: string, loanId: string, input: UpdateLoanInput) {
  const loan = await LoanModel.findOne({ _id: loanId, userId });
  if (!loan) {
    throw new AppError(404, 'NOT_FOUND', 'Loan not found');
  }

  if (loan.status === 'CANCELLED') {
    throw new AppError(422, 'BUSINESS_RULE', 'Cannot edit a cancelled loan');
  }

  const nonVoidedCount = await RepaymentModel.countDocuments({
    loanId: loan._id,
    userId,
    voided: false,
  });

  if (nonVoidedCount > 0 && (input.amount !== undefined || input.type !== undefined)) {
    throw new AppError(
      422,
      'BUSINESS_RULE',
      'Cannot edit amount or type once the loan has repayments',
    );
  }

  if (input.type !== undefined) loan.type = input.type;
  if (input.amount !== undefined) loan.amount = input.amount;
  if (input.loanDate !== undefined) loan.loanDate = new Date(input.loanDate);
  if (input.dueDate !== undefined) {
    if (input.dueDate === null) {
      delete loan.dueDate;
    } else {
      loan.dueDate = new Date(input.dueDate);
    }
  }
  if (input.description !== undefined) {
    if (input.description === null) {
      delete loan.description;
    } else {
      loan.description = input.description;
    }
  }

  if (loan.dueDate && loan.dueDate < loan.loanDate) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Due date must be on or after loan date');
  }

  await loan.save();
  return getLoanDetail(userId, loanId);
}

export async function cancelLoan(userId: string, loanId: string, reason?: string) {
  const loan = await LoanModel.findOne({ _id: loanId, userId });
  if (!loan) {
    throw new AppError(404, 'NOT_FOUND', 'Loan not found');
  }

  if (loan.status === 'CANCELLED') {
    throw new AppError(422, 'BUSINESS_RULE', 'Loan is already cancelled');
  }

  const nonVoidedCount = await RepaymentModel.countDocuments({
    loanId: loan._id,
    userId,
    voided: false,
  });

  if (nonVoidedCount > 0) {
    throw new AppError(
      422,
      'BUSINESS_RULE',
      'Cannot cancel a loan with active repayments. Void repayments first.',
    );
  }

  loan.status = 'CANCELLED';
  loan.cancelledAt = new Date();
  if (reason) loan.cancelReason = reason;
  await loan.save();
}

export async function deleteLoan(userId: string, loanId: string): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const loan = await LoanModel.findOne({ _id: loanId, userId }).session(session);
      if (!loan) {
        throw new AppError(404, 'NOT_FOUND', 'Loan not found');
      }

      await RepaymentModel.deleteMany({ loanId: loan._id, userId }).session(session);
      await loan.deleteOne({ session });
    });
  } finally {
    await session.endSession();
  }
}
