import mongoose from 'mongoose';
import { getDhakaTodayStart, addDays } from '../../utils/dates.js';
import { PersonModel } from '../people/person.model.js';

export interface DashboardSummary {
  toReceive: number;
  toGive: number;
  net: number;
  overdueCount: number;
  overdueAmount: number;
  upcomingCount: number;
  upcomingAmount: number;
}

export async function getDashboardSummary(userId: string): Promise<DashboardSummary> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const today = getDhakaTodayStart();
  const upcomingEnd = addDays(today, 15);
  const people = await PersonModel.find({
    userId: userObjectId,
    archivedAt: null,
  }).lean();

  let toReceive = 0;
  let toGive = 0;
  let overdueCount = 0;
  let overdueAmount = 0;
  let upcomingCount = 0;
  let upcomingAmount = 0;

  for (const person of people) {
    if (person.balance > 0) toReceive += person.balance;
    else if (person.balance < 0) toGive += Math.abs(person.balance);

    if (person.balance !== 0 && person.dueDate) {
      if (person.dueDate < today) {
        overdueCount += 1;
        overdueAmount += Math.abs(person.balance);
      } else if (person.dueDate < upcomingEnd) {
        upcomingCount += 1;
        upcomingAmount += Math.abs(person.balance);
      }
    }
  }

  return {
    toReceive,
    toGive,
    net: toReceive - toGive,
    overdueCount,
    overdueAmount,
    upcomingCount,
    upcomingAmount,
  };
}

export async function getDashboardOverdue(userId: string) {
  const today = getDhakaTodayStart();
  return PersonModel.find({
    userId,
    archivedAt: null,
    balance: { $ne: 0 },
    dueDate: { $exists: true, $ne: null, $lt: today },
  }).sort({ dueDate: 1 });
}

export async function getDashboardUpcoming(userId: string, days = 14) {
  const today = getDhakaTodayStart();
  const end = addDays(today, days + 1);
  return PersonModel.find({
    userId,
    archivedAt: null,
    balance: { $ne: 0 },
    dueDate: { $exists: true, $ne: null, $gte: today, $lt: end },
  }).sort({ dueDate: 1 });
}
