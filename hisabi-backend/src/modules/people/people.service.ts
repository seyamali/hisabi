import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { normalizeBdPhone } from '../../utils/phone.js';
import { LoanModel } from '../loans/loan.model.js';
import { PersonModel } from './person.model.js';
import type { CreatePersonInput, UpdatePersonInput } from './people.schema.js';

export interface PersonSummary {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  archived: boolean;
  totalReceivable: number;
  totalPayable: number;
  createdAt: string;
  updatedAt: string;
}

export async function listPeople(
  userId: string,
  options: { search?: string | undefined; archived: boolean },
): Promise<PersonSummary[]> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const match: Record<string, unknown> = {
    userId: userObjectId,
    archived: options.archived,
  };

  if (options.search) {
    const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    match['$or'] = [{ name: regex }, { phone: regex }];
  }

  const rows = await PersonModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    name: string;
    phone: string;
    email?: string;
    notes?: string;
    archived: boolean;
    createdAt: Date;
    updatedAt: Date;
    totalReceivable: number;
    totalPayable: number;
  }>([
    { $match: match },
    { $sort: { name: 1 } },
    {
      $lookup: {
        from: 'loans',
        let: { personId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$personId', '$$personId'] },
              userId: userObjectId,
              status: { $in: ['ACTIVE', 'PARTIAL'] },
            },
          },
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
              repaid: { $ifNull: [{ $arrayElemAt: ['$repayStats.sum', 0] }, 0] },
            },
          },
          {
            $project: {
              type: 1,
              outstanding: { $max: [{ $subtract: ['$amount', '$repaid'] }, 0] },
            },
          },
        ],
        as: 'activeLoans',
      },
    },
    {
      $addFields: {
        totalReceivable: {
          $sum: {
            $map: {
              input: {
                $filter: {
                  input: '$activeLoans',
                  as: 'l',
                  cond: { $eq: ['$$l.type', 'GIVEN'] },
                },
              },
              as: 'g',
              in: '$$g.outstanding',
            },
          },
        },
        totalPayable: {
          $sum: {
            $map: {
              input: {
                $filter: {
                  input: '$activeLoans',
                  as: 'l',
                  cond: { $eq: ['$$l.type', 'TAKEN'] },
                },
              },
              as: 't',
              in: '$$t.outstanding',
            },
          },
        },
      },
    },
  ]);

  return rows.map((row) => ({
    id: String(row._id),
    name: row.name,
    phone: row.phone,
    ...(row.email !== undefined ? { email: row.email } : {}),
    ...(row.notes !== undefined ? { notes: row.notes } : {}),
    archived: row.archived,
    totalReceivable: row.totalReceivable ?? 0,
    totalPayable: row.totalPayable ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function createPerson(
  userId: string,
  input: CreatePersonInput,
): Promise<PersonSummary> {
  const phone = input.phone?.trim() ? normalizeBdPhone(input.phone) : undefined;
  if (phone) {
    const existing = await PersonModel.findOne({ userId, phone });
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'A person with this number already exists');
    }
  }

  const person = await PersonModel.create({
    userId: new mongoose.Types.ObjectId(userId),
    name: input.name,
    ...(phone ? { phone } : {}),
    ...(input.email ? { email: input.email } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
  });

  return {
    id: String(person._id),
    name: person.name,
    phone: person.phone ?? '',
    ...(person.email !== undefined ? { email: person.email } : {}),
    ...(person.notes !== undefined ? { notes: person.notes } : {}),
    archived: person.archived,
    totalReceivable: 0,
    totalPayable: 0,
    createdAt: person.createdAt.toISOString(),
    updatedAt: person.updatedAt.toISOString(),
  };
}

export async function getPersonById(userId: string, personId: string) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) {
    throw new AppError(404, 'NOT_FOUND', 'Person not found');
  }

  const loans = await LoanModel.find({ userId, personId: person._id })
    .sort({ loanDate: -1 })
    .lean();

  return {
    person: {
      id: String(person._id),
      name: person.name,
      phone: person.phone,
      ...(person.email !== undefined ? { email: person.email } : {}),
      ...(person.notes !== undefined ? { notes: person.notes } : {}),
      archived: person.archived,
      createdAt: person.createdAt.toISOString(),
      updatedAt: person.updatedAt.toISOString(),
    },
    loansCount: loans.length,
  };
}

export async function updatePerson(
  userId: string,
  personId: string,
  input: UpdatePersonInput,
) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) {
    throw new AppError(404, 'NOT_FOUND', 'Person not found');
  }

  if (input.name !== undefined) person.name = input.name;
  if (input.phone !== undefined) person.phone = normalizeBdPhone(input.phone);
  if (input.email !== undefined) {
    if (input.email === null) {
      delete person.email;
    } else {
      person.email = input.email;
    }
  }
  if (input.notes !== undefined) {
    if (input.notes === null) {
      delete person.notes;
    } else {
      person.notes = input.notes;
    }
  }

  await person.save();

  return {
    id: String(person._id),
    name: person.name,
    phone: person.phone,
    ...(person.email !== undefined ? { email: person.email } : {}),
    ...(person.notes !== undefined ? { notes: person.notes } : {}),
    archived: person.archived,
    createdAt: person.createdAt.toISOString(),
    updatedAt: person.updatedAt.toISOString(),
  };
}

export async function setPersonArchived(
  userId: string,
  personId: string,
  archived: boolean,
): Promise<void> {
  const updated = await PersonModel.findOneAndUpdate(
    { _id: personId, userId },
    { $set: { archived } },
    { new: true },
  );
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Person not found');
  }
}
