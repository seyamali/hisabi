import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { getDhakaTodayStart } from '../../utils/dates.js';
import { normalizeBdPhone } from '../../utils/phone.js';
import { EntryModel } from '../entries/entry.model.js';
import { listEntries } from '../entries/entries.service.js';
import { deriveLedgerStatus } from '../entries/ledger.js';
import { PersonModel, type IPerson } from './person.model.js';
import type { CreatePersonInput, UpdatePersonInput } from './people.schema.js';

function personResponse(person: IPerson) {
  return {
    id: String(person._id),
    name: person.name,
    ...(person.phone ? { phone: person.phone } : { phone: '' }),
    type: person.type,
    ...(person.notes ? { notes: person.notes } : {}),
    balance: person.balance,
    ...(person.dueDate ? { dueDate: person.dueDate.toISOString() } : {}),
    archived: Boolean(person.archivedAt),
    ...(person.lastEntryAt ? { lastEntryAt: person.lastEntryAt.toISOString() } : {}),
    createdAt: person.createdAt.toISOString(),
    updatedAt: person.updatedAt.toISOString(),
  };
}

export async function listPeople(
  userId: string,
  options: {
    search?: string;
    type?: 'CUSTOMER' | 'SUPPLIER';
    status?: 'all' | 'overdue' | 'upcoming' | 'settled';
    archived: boolean;
  },
) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const today = getDhakaTodayStart();
  const match: Record<string, unknown> = {
    userId: userObjectId,
    ...(options.archived ? { archivedAt: { $ne: null } } : { archivedAt: null }),
  };
  if (options.search) {
    const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    match['$or'] = [{ name: regex }, { phone: regex }];
  }
  if (options.type) match['type'] = options.type;

  const people = await PersonModel.find(match).sort({ name: 1 }).lean();
  const items = people
    .map((person) => ({
      ...personResponse(person as unknown as IPerson),
      status: deriveLedgerStatus(
        person.balance,
        person.dueDate,
        today,
      ),
    }))
    .filter((person) => {
      if (!options.status || options.status === 'all') return true;
      if (options.status === 'settled') return person.status === 'SETTLED';
      if (options.status === 'overdue') return person.status === 'OVERDUE';
      if (options.status === 'upcoming') {
        if (!person.dueDate) return false;
        const due = new Date(person.dueDate);
        return person.status === 'ACTIVE' && due >= today && due <= new Date(today.getTime() + 14 * 86400000);
      }
      return true;
    });

  const visiblePeople = await PersonModel.find({
    userId: userObjectId,
    archivedAt: null,
  }).lean();
  let toReceive = 0;
  let toGive = 0;
  let customers = 0;
  let suppliers = 0;
  for (const person of visiblePeople) {
    if (person.type === 'CUSTOMER') customers += 1;
    else suppliers += 1;
    if (person.balance > 0) toReceive += person.balance;
    if (person.balance < 0) toGive += Math.abs(person.balance);
  }

  return {
    totals: { toReceive, toGive, net: toReceive - toGive },
    counts: { customers, suppliers },
    items,
  };
}

export async function createPerson(userId: string, input: CreatePersonInput) {
  const phone = input.phone?.trim() ? normalizeBdPhone(input.phone) : undefined;
  if (phone) {
    const existing = await PersonModel.findOne({ userId, phone, archivedAt: null });
    if (existing) throw new AppError(409, 'CONFLICT', 'A person with this number already exists');
  }

  const person = await PersonModel.create({
    userId: new mongoose.Types.ObjectId(userId),
    name: input.name,
    ...(phone ? { phone } : {}),
    type: input.type,
    ...(input.notes ? { notes: input.notes } : {}),
    balance: 0,
  });
  return personResponse(person);
}

export async function getPersonById(userId: string, personId: string) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) throw new AppError(404, 'NOT_FOUND', 'Person not found');

  const entries = await listEntries(userId, personId);
  const status = deriveLedgerStatus(person.balance, person.dueDate, getDhakaTodayStart());
  return { person: { ...personResponse(person), status }, entries };
}

export async function updatePerson(userId: string, personId: string, input: UpdatePersonInput) {
  const person = await PersonModel.findOne({ _id: personId, userId });
  if (!person) throw new AppError(404, 'NOT_FOUND', 'Person not found');

  if (input.name !== undefined) person.name = input.name;
  if (input.phone !== undefined) {
    if (input.phone === null || input.phone.trim() === '') {
      delete person.phone;
    } else {
      person.phone = normalizeBdPhone(input.phone);
    }
  }
  if (input.type !== undefined) person.type = input.type;
  if (input.notes !== undefined) {
    if (input.notes === null) delete person.notes;
    else person.notes = input.notes;
  }
  if (input.dueDate !== undefined) {
    if (input.dueDate === null) delete person.dueDate;
    else person.dueDate = new Date(input.dueDate);
  }
  await person.save();
  return personResponse(person);
}

export async function setPersonArchived(
  userId: string,
  personId: string,
  archived: boolean,
): Promise<void> {
  const updated = await PersonModel.findOneAndUpdate(
    { _id: personId, userId },
    { $set: archived ? { archivedAt: new Date() } : { archivedAt: null } },
  );
  if (!updated) throw new AppError(404, 'NOT_FOUND', 'Person not found');
}

export async function recalculateBalance(userId: string, personId: string): Promise<number> {
  const personObjectId = new mongoose.Types.ObjectId(personId);
  const result = await EntryModel.aggregate<{ total: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), personId: personObjectId } },
    { $group: { _id: null, total: { $sum: { $subtract: ['$gave', '$received'] } } } },
  ]);
  const balance = result[0]?.total ?? 0;

  let dueDate: Date | undefined;
  if (balance !== 0) {
    const earliest = await EntryModel.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      personId: personObjectId,
      dueDate: { $exists: true, $ne: null },
    }).sort({ dueDate: 1 });
    dueDate = earliest?.dueDate;
  }

  await PersonModel.updateOne(
    { _id: personObjectId, userId: new mongoose.Types.ObjectId(userId) },
    { $set: { balance, dueDate: dueDate ?? null } },
  );
  return balance;
}
