import mongoose from 'mongoose';
import { addDays, getDhakaTodayStart } from '../../utils/dates.js';
import { LoanModel } from '../loans/loan.model.js';

export interface DashboardSummary {
  totalLent: number;
  totalBorrowed: number;
  totalCollected: number;
  totalRepaid: number;
  receivable: number;
  payable: number;
  netPosition: number;
  overdueCount: number;
  overdueAmount: number;
}

export interface UpcomingItem {
  loanId: string;
  person: {
    id: string;
    name: string;
    phone: string;
  };
  type: 'GIVEN' | 'TAKEN';
  outstanding: number;
  dueDate: string;
  isOverdue: boolean;
}

export async function getDashboardSummary(userId: string): Promise<DashboardSummary> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const todayStart = getDhakaTodayStart();

  const rows = await LoanModel.aggregate<{
    _id: 'GIVEN' | 'TAKEN';
    totalAmount: number;
    totalRepaid: number;
    overdueCount: number;
    overdueAmount: number;
  }>([
    {
      $match: {
        userId: userObjectId,
        status: { $ne: 'CANCELLED' },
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
        repaidAmount: { $ifNull: [{ $arrayElemAt: ['$repayStats.sum', 0] }, 0] },
      },
    },
    {
      $addFields: {
        outstanding: { $max: [{ $subtract: ['$amount', '$repaidAmount'] }, 0] },
        isOverdue: {
          $and: [
            { $in: ['$status', ['ACTIVE', 'PARTIAL']] },
            { $ne: ['$dueDate', null] },
            { $lt: ['$dueDate', todayStart] },
          ],
        },
      },
    },
    {
      $group: {
        _id: '$type',
        totalAmount: { $sum: '$amount' },
        totalRepaid: { $sum: '$repaidAmount' },
        overdueCount: { $sum: { $cond: ['$isOverdue', 1, 0] } },
        overdueAmount: { $sum: { $cond: ['$isOverdue', '$outstanding', 0] } },
      },
    },
  ]);

  let totalLent = 0;
  let totalBorrowed = 0;
  let totalCollected = 0;
  let totalRepaid = 0;
  let overdueCount = 0;
  let overdueAmount = 0;

  for (const row of rows) {
    if (row._id === 'GIVEN') {
      totalLent = row.totalAmount;
      totalCollected = row.totalRepaid;
    } else if (row._id === 'TAKEN') {
      totalBorrowed = row.totalAmount;
      totalRepaid = row.totalRepaid;
    }
    overdueCount += row.overdueCount;
    overdueAmount += row.overdueAmount;
  }

  const receivable = totalLent - totalCollected;
  const payable = totalBorrowed - totalRepaid;
  const netPosition = receivable - payable;

  return {
    totalLent,
    totalBorrowed,
    totalCollected,
    totalRepaid,
    receivable,
    payable,
    netPosition,
    overdueCount,
    overdueAmount,
  };
}

export async function getDashboardUpcoming(
  userId: string,
  days = 14,
): Promise<UpcomingItem[]> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const todayStart = getDhakaTodayStart();
  const windowEnd = addDays(todayStart, days + 1);

  const rows = await LoanModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    type: 'GIVEN' | 'TAKEN';
    dueDate: Date;
    outstanding: number;
    person: { _id: mongoose.Types.ObjectId; name: string; phone: string };
  }>([
    {
      $match: {
        userId: userObjectId,
        status: { $in: ['ACTIVE', 'PARTIAL'] },
        dueDate: { $exists: true, $ne: null, $lt: windowEnd },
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
      $lookup: {
        from: 'people',
        localField: 'personId',
        foreignField: '_id',
        as: 'personDoc',
      },
    },
    { $unwind: '$personDoc' },
    {
      $addFields: {
        repaidAmount: { $ifNull: [{ $arrayElemAt: ['$repayStats.sum', 0] }, 0] },
      },
    },
    {
      $project: {
        type: 1,
        dueDate: 1,
        outstanding: { $max: [{ $subtract: ['$amount', '$repaidAmount'] }, 0] },
        person: {
          _id: '$personDoc._id',
          name: '$personDoc.name',
          phone: '$personDoc.phone',
        },
      },
    },
    { $sort: { dueDate: 1 } },
  ]);

  return rows.map((row) => ({
    loanId: String(row._id),
    person: {
      id: String(row.person._id),
      name: row.person.name,
      phone: row.person.phone,
    },
    type: row.type,
    outstanding: row.outstanding,
    dueDate: row.dueDate.toISOString(),
    isOverdue: row.dueDate < todayStart,
  }));
}
