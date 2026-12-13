import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { EntryModel, type IEntry } from './entry.model.js';
import { PersonModel } from '../people/person.model.js';
import type { CreateEntryInput, UpdateEntryInput } from './entries.schema.js';
import { validateEntryAmounts } from './ledger.js';

function normalizeEntryInput(input: CreateEntryInput | UpdateEntryInput) {
  const gave = input.gave ?? 0;
  const received = input.received ?? 0;
  validateEntryAmounts(gave, received);
  return { gave, received };
}

async function syncPersonDueDate(userId: string, personId: mongoose.Types.ObjectId) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) return;

  if (person.balance === 0) {
    delete person.dueDate;
  } else {
    const datedEntry = await EntryModel.findOne({
      userId,
      personId,
      dueDate: { $exists: true, $ne: null },
    }).sort({ dueDate: 1 });
    if (datedEntry?.dueDate) person.dueDate = datedEntry.dueDate;
    else delete person.dueDate;
  }
  const lastEntry = await EntryModel.findOne({ userId, personId })
    .sort({ date: -1, createdAt: -1 });
  if (lastEntry) person.lastEntryAt = lastEntry.date;
  else delete person.lastEntryAt;
  await person.save();
}

export async function recalculateBalance(userId: string, personId: string): Promise<number> {
  const personObjectId = new mongoose.Types.ObjectId(personId);
  const result = await EntryModel.aggregate<{ total: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), personId: personObjectId } },
    {
      $group: {
        _id: null,
        total: { $sum: { $subtract: ['$gave', '$received'] } },
      },
    },
  ]);
  const balance = result[0]?.total ?? 0;
  await PersonModel.updateOne(
    { _id: personObjectId, userId: new mongoose.Types.ObjectId(userId) },
    { $set: { balance } },
  );
  await syncPersonDueDate(userId, personObjectId);
  return balance;
}

function entryResponse(entry: IEntry) {
  return {
    id: String(entry._id),
    personId: String(entry.personId),
    gave: entry.gave,
    received: entry.received,
    note: entry.note ?? '',
    date: entry.date.toISOString(),
    ...(entry.dueDate ? { dueDate: entry.dueDate.toISOString() } : {}),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export async function createEntry(userId: string, personId: string, input: CreateEntryInput) {
  const personObjectId = new mongoose.Types.ObjectId(personId);
  const person = await PersonModel.findOne({ _id: personObjectId, userId });
  if (!person) throw new AppError(404, 'NOT_FOUND', 'Person not found');

  const { gave, received } = normalizeEntryInput(input);
  const entry = await EntryModel.create({
    userId: new mongoose.Types.ObjectId(userId),
    personId: personObjectId,
    gave,
    received,
    note: input.note ?? '',
    date: input.date ? new Date(input.date) : new Date(),
    ...(input.dueDate ? { dueDate: new Date(input.dueDate) } : {}),
  });

  const balanceDelta = gave - received;
  await PersonModel.updateOne(
    { _id: personObjectId, userId: new mongoose.Types.ObjectId(userId) },
    {
      $inc: { balance: balanceDelta },
      $set: {
        lastEntryAt: entry.date,
        ...(input.dueDate ? { dueDate: new Date(input.dueDate) } : {}),
      },
    },
  );
  await syncPersonDueDate(userId, personObjectId);

  const updatedPerson = await PersonModel.findById(personObjectId);
  return { entry: entryResponse(entry), personBalance: updatedPerson?.balance ?? 0 };
}

export async function updateEntry(userId: string, entryId: string, input: UpdateEntryInput) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const oldEntry = await EntryModel.findOne({ _id: entryId, userId: userObjectId });
  if (!oldEntry) throw new AppError(404, 'NOT_FOUND', 'Entry not found');

  const newGave = input.gave ?? oldEntry.gave;
  const newReceived = input.received ?? oldEntry.received;
  normalizeEntryInput({ gave: newGave, received: newReceived });

  const oldValue = oldEntry.gave - oldEntry.received;
  const newValue = newGave - newReceived;
  const difference = newValue - oldValue;

  oldEntry.gave = newGave;
  oldEntry.received = newReceived;
  if (input.note !== undefined) oldEntry.note = input.note ?? '';
  if (input.date !== undefined) oldEntry.date = new Date(input.date);
  if (input.dueDate !== undefined) {
    if (input.dueDate === null) {
      delete oldEntry.dueDate;
    } else {
      oldEntry.dueDate = new Date(input.dueDate);
    }
  }
  await oldEntry.save();

  await PersonModel.updateOne(
    { _id: oldEntry.personId, userId: userObjectId },
    { $inc: { balance: difference }, $set: { lastEntryAt: oldEntry.date } },
  );
  await syncPersonDueDate(userId, oldEntry.personId);

  const person = await PersonModel.findById(oldEntry.personId);
  return { entry: entryResponse(oldEntry), personBalance: person?.balance ?? 0 };
}

export async function deleteEntry(userId: string, entryId: string): Promise<void> {
  const entry = await EntryModel.findOne({ _id: entryId, userId });
  if (!entry) throw new AppError(404, 'NOT_FOUND', 'Entry not found');

  await EntryModel.deleteOne({ _id: entry._id, userId });
  await PersonModel.updateOne(
    { _id: entry.personId, userId },
    { $inc: { balance: -(entry.gave - entry.received) } },
  );
  await syncPersonDueDate(userId, entry.personId);
}

export async function listEntries(userId: string, personId: string) {
  const entries = await EntryModel.find({ userId, personId })
    .sort({ date: -1, createdAt: -1 })
    .lean();

  const ascending = await EntryModel.find({ userId, personId })
    .sort({ date: 1, createdAt: 1 })
    .lean();
  const balanceById = new Map<string, number>();
  let balance = 0;
  for (const entry of ascending) {
    balance += entry.gave - entry.received;
    balanceById.set(String(entry._id), balance);
  }

  return entries.map((entry) => ({
    id: String(entry._id),
    personId: String(entry.personId),
    gave: entry.gave,
    received: entry.received,
    note: entry.note ?? '',
    date: entry.date.toISOString(),
    ...(entry.dueDate ? { dueDate: entry.dueDate.toISOString() } : {}),
    runningBalance: balanceById.get(String(entry._id)) ?? 0,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  }));
}
