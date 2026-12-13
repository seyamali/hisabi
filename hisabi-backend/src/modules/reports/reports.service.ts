import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { EntryModel } from '../entries/entry.model.js';
import { PersonModel } from '../people/person.model.js';

function monthRange(year: number, month: number): { start: Date; end: Date } {
  const mm = String(month).padStart(2, '0');
  const start = new Date(`${year}-${mm}-01T00:00:00.000+06:00`);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nmm = String(nextMonth).padStart(2, '0');
  return {
    start,
    end: new Date(`${nextYear}-${nmm}-01T00:00:00.000+06:00`),
  };
}

export async function getMonthlyReport(userId: string, year: number, month: number) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const { start, end } = monthRange(year, month);
  const entries = await EntryModel.find({
    userId: userObjectId,
    date: { $gte: start, $lt: end },
  }).populate('personId', 'name phone').sort({ date: -1 }).lean();

  let gave = 0;
  let received = 0;
  const activity = entries.map((entry) => {
    gave += entry.gave;
    received += entry.received;
    const person = entry.personId as unknown as { name?: string; phone?: string } | null;
    return {
      id: String(entry._id),
      personId: String(typeof entry.personId === 'object' && entry.personId ? (entry.personId as { _id?: unknown })._id ?? '' : entry.personId),
      personName: person?.name ?? 'Unknown',
      gave: entry.gave,
      received: entry.received,
      note: entry.note ?? '',
      date: entry.date.toISOString(),
    };
  });

  const last6Months: Array<{ year: number; month: number; gave: number; received: number }> = [];
  for (let offset = 5; offset >= 0; offset--) {
    let m = month - offset;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const range = monthRange(y, m);
    const rows = await EntryModel.aggregate<{ _id: null; gave: number; received: number }>([
      { $match: { userId: userObjectId, date: { $gte: range.start, $lt: range.end } } },
      { $group: { _id: null, gave: { $sum: '$gave' }, received: { $sum: '$received' } } },
    ]);
    last6Months.push({
      year: y,
      month: m,
      gave: rows[0]?.gave ?? 0,
      received: rows[0]?.received ?? 0,
    });
  }

  return { year, month, gave, received, last6Months, activity };
}

export async function getSixMonthReport(userId: string) {
  const now = new Date();
  const dhaka = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
  }).format(now);
  const [yearText, monthText] = dhaka.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const months: Array<{ year: number; month: number; gave: number; received: number }> = [];

  for (let offset = 5; offset >= 0; offset--) {
    let m = month - offset;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const range = monthRange(y, m);
    const rows = await EntryModel.aggregate<{ gave: number; received: number }>([
      { $match: { userId: userObjectId, date: { $gte: range.start, $lt: range.end } } },
      { $group: { _id: null, gave: { $sum: '$gave' }, received: { $sum: '$received' } } },
    ]);
    months.push({ year: y, month: m, gave: rows[0]?.gave ?? 0, received: rows[0]?.received ?? 0 });
  }
  return { items: months };
}

export async function getPersonStatement(
  userId: string,
  personId: string,
  from?: string,
  to?: string,
) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) throw new AppError(404, 'NOT_FOUND', 'Person not found');

  const match: Record<string, unknown> = { userId, personId: person._id };
  if (from || to) {
    const dateRange: Record<string, Date> = {};
    if (from) dateRange['$gte'] = new Date(from);
    if (to) dateRange['$lte'] = new Date(to);
    match['date'] = dateRange;
  }

  const entries = await EntryModel.find(match).sort({ date: 1, createdAt: 1 }).lean();
  let balance = 0;
  let gave = 0;
  let received = 0;
  const items = entries.map((entry) => {
    gave += entry.gave;
    received += entry.received;
    balance += entry.gave - entry.received;
    return {
      id: String(entry._id),
      gave: entry.gave,
      received: entry.received,
      note: entry.note ?? '',
      date: entry.date.toISOString(),
      ...(entry.dueDate ? { dueDate: entry.dueDate.toISOString() } : {}),
      runningBalance: balance,
    };
  });

  return {
    person: {
      id: String(person._id),
      name: person.name,
      phone: person.phone ?? '',
      balance: person.balance,
    },
    totals: { gave, received, net: gave - received, balance },
    items,
  };
}
