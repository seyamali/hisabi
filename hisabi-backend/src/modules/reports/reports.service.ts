import mongoose from 'mongoose';
import { LoanModel } from '../loans/loan.model.js';
import { RepaymentModel } from '../repayments/repayment.model.js';

export interface MonthlyActivityItem {
  id: string;
  kind: 'LOAN_GIVEN' | 'LOAN_TAKEN' | 'REPAYMENT_IN' | 'REPAYMENT_OUT';
  personName: string;
  amount: number;
  date: string;
  method?: string;
}

export interface MonthBar {
  year: number;
  month: number;
  lent: number;
  collected: number;
}

function monthRangeUtc(year: number, month: number): { start: Date; end: Date } {
  // Asia/Dhaka (+06:00) month boundaries
  const mm = String(month).padStart(2, '0');
  const start = new Date(`${year}-${mm}-01T00:00:00.000+06:00`);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nmm = String(nextMonth).padStart(2, '0');
  const end = new Date(`${nextYear}-${nmm}-01T00:00:00.000+06:00`);
  return { start, end };
}

export async function getMonthlyReport(userId: string, year: number, month: number) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const { start, end } = monthRangeUtc(year, month);

  const [loans, repayments] = await Promise.all([
    LoanModel.find({
      userId: userObjectId,
      status: { $ne: 'CANCELLED' },
      loanDate: { $gte: start, $lt: end },
    })
      .populate('personId', 'name')
      .lean(),
    RepaymentModel.find({
      userId: userObjectId,
      voided: false,
      paymentDate: { $gte: start, $lt: end },
    })
      .populate({
        path: 'loanId',
        select: 'type personId',
        populate: { path: 'personId', select: 'name' },
      })
      .lean(),
  ]);

  let lentOut = 0;
  let borrowed = 0;
  let collected = 0;
  let repaid = 0;

  const activity: MonthlyActivityItem[] = [];

  for (const l of loans) {
    const personName =
      typeof l.personId === 'object' && l.personId !== null && 'name' in l.personId
        ? String((l.personId as { name: string }).name)
        : 'Unknown';

    if (l.type === 'GIVEN') lentOut += l.amount;
    else borrowed += l.amount;

    activity.push({
      id: String(l._id),
      kind: l.type === 'GIVEN' ? 'LOAN_GIVEN' : 'LOAN_TAKEN',
      personName,
      amount: l.amount,
      date: l.loanDate.toISOString(),
    });
  }

  for (const r of repayments) {
    const loanDoc = r.loanId as unknown as {
      type?: 'GIVEN' | 'TAKEN';
      personId?: { name?: string };
    } | null;
    const loanType = loanDoc?.type ?? 'GIVEN';
    const personName = loanDoc?.personId?.name ?? 'Unknown';

    if (loanType === 'GIVEN') collected += r.amount;
    else repaid += r.amount;

    activity.push({
      id: String(r._id),
      kind: loanType === 'GIVEN' ? 'REPAYMENT_IN' : 'REPAYMENT_OUT',
      personName,
      amount: r.amount,
      date: r.paymentDate.toISOString(),
      method: r.paymentMethod,
    });
  }

  activity.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Last 6 months ending at (year, month)
  const last6Months: MonthBar[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    let m = month - offset;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const r = monthRangeUtc(y, m);
    const [mLoans, mReps] = await Promise.all([
      LoanModel.aggregate<{ total: number }>([
        {
          $match: {
            userId: userObjectId,
            type: 'GIVEN',
            status: { $ne: 'CANCELLED' },
            loanDate: { $gte: r.start, $lt: r.end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      RepaymentModel.aggregate<{ total: number }>([
        {
          $match: {
            userId: userObjectId,
            voided: false,
            paymentDate: { $gte: r.start, $lt: r.end },
          },
        },
        {
          $lookup: {
            from: 'loans',
            localField: 'loanId',
            foreignField: '_id',
            as: 'loanDoc',
          },
        },
        { $unwind: '$loanDoc' },
        { $match: { 'loanDoc.type': 'GIVEN' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    last6Months.push({
      year: y,
      month: m,
      lent: mLoans[0]?.total ?? 0,
      collected: mReps[0]?.total ?? 0,
    });
  }

  return {
    year,
    month,
    lentOut,
    collected,
    borrowed,
    repaid,
    last6Months,
    activity,
  };
}
