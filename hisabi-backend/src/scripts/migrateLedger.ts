import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';

const dryRun = process.argv.includes('--dry-run');

async function run() {
  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is unavailable');

  const loans = db.collection('loans');
  const repayments = db.collection('repayments');
  const people = db.collection('people');
  const entries = db.collection('entries');

  const oldLoanRows = await loans.find({ status: { $ne: 'CANCELLED' } }).toArray();
  const cancelledCount = await loans.countDocuments({ status: 'CANCELLED' });
  const repaymentRows = await repayments.find({ voided: false }).toArray();
  const beforeLoans = await loans.aggregate([
    { $match: { status: { $ne: 'CANCELLED' } } },
    { $group: { _id: '$userId', total: { $sum: '$amount' } } },
  ]).toArray();
  const beforeRepayments = await repayments.aggregate([
    { $match: { voided: false } },
    { $group: { _id: '$userId', total: { $sum: '$amount' } } },
  ]).toArray();

  let loanEntriesCreated = 0;
  let loanEntriesSkipped = 0;
  let repaymentEntriesCreated = 0;
  let repaymentEntriesSkipped = 0;

  for (const loan of oldLoanRows) {
    const existing = await entries.findOne({ migrationLoanId: loan['_id'] });
    if (existing) {
      loanEntriesSkipped += 1;
      continue;
    }
    const person = await people.findOne({ _id: loan['personId'], userId: loan['userId'] });
    if (!person) {
      console.log(`SKIP loan ${loan['_id']}: person ${loan['personId']} not found`);
      loanEntriesSkipped += 1;
      continue;
    }
    const entry = {
      userId: loan['userId'],
      personId: loan['personId'],
      gave: loan['type'] === 'GIVEN' ? loan['amount'] : 0,
      received: loan['type'] === 'TAKEN' ? loan['amount'] : 0,
      note: loan['description'] ?? '',
      date: loan['loanDate'],
      ...(loan['dueDate'] ? { dueDate: loan['dueDate'] } : {}),
      migrationLoanId: loan['_id'],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    if (dryRun) console.log(`CREATE loan entry ${loan['_id']}`, entry);
    else await entries.insertOne(entry);
    loanEntriesCreated += 1;
  }

  for (const repayment of repaymentRows) {
    const existing = await entries.findOne({ migrationRepaymentId: repayment['_id'] });
    if (existing) {
      repaymentEntriesSkipped += 1;
      continue;
    }
    const loan = await loans.findOne({ _id: repayment['loanId'] });
    if (!loan || loan['status'] === 'CANCELLED') continue;
    const entry = {
      userId: repayment['userId'],
      personId: loan['personId'],
      gave: loan['type'] === 'TAKEN' ? repayment['amount'] : 0,
      received: loan['type'] === 'GIVEN' ? repayment['amount'] : 0,
      note: repayment['note'] ?? '',
      date: repayment['paymentDate'],
      migrationRepaymentId: repayment['_id'],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    if (dryRun) console.log(`CREATE repayment entry ${repayment['_id']}`, entry);
    else await entries.insertOne(entry);
    repaymentEntriesCreated += 1;
  }

  if (!dryRun) {
    for (const person of await people.find({}).toArray()) {
      const totals = await entries.aggregate([
        { $match: { userId: person['userId'], personId: person['_id'] } },
        { $group: { _id: null, total: { $sum: { $subtract: ['$gave', '$received'] } } } },
      ]).toArray();
      const balance = totals[0]?.['total'] ?? 0;
      let dueDate: Date | undefined;
      if (balance !== 0) {
        const earliest = await entries.find({ userId: person['userId'], personId: person['_id'], dueDate: { $exists: true, $ne: null } })
          .sort({ dueDate: 1 }).limit(1).toArray();
        dueDate = earliest[0]?.['dueDate'];
      }
      const latest = await entries.find({ userId: person['userId'], personId: person['_id'] })
        .sort({ date: -1, createdAt: -1 }).limit(1).toArray();
      const archived = typeof person['archived'] === 'boolean'
        ? { archivedAt: person['archived'] ? new Date() : null }
        : {};
      await people.updateOne(
        { _id: person['_id'] },
        {
          $set: {
            type: person['type'] ?? 'CUSTOMER',
            balance,
            ...(dueDate ? { dueDate } : {}),
            ...(latest[0] ? { lastEntryAt: latest[0]['date'] } : {}),
            ...archived,
          },
          ...(dueDate ? {} : { $unset: { dueDate: 1 } }),
        },
      );
    }
  }

  const after = await entries.aggregate([
    { $group: { _id: '$userId', gave: { $sum: '$gave' }, received: { $sum: '$received' } } },
  ]).toArray();

  console.log(dryRun ? 'DRY RUN - no changes written' : 'Migration completed');
  console.log(`Loan entries created: ${loanEntriesCreated}`);
  console.log(`Loan entries skipped: ${loanEntriesSkipped}`);
  console.log(`Repayment entries created: ${repaymentEntriesCreated}`);
  console.log(`Repayment entries skipped: ${repaymentEntriesSkipped}`);
  console.log(`Cancelled loans skipped: ${cancelledCount}`);
  const oldLoansByUser = new Map(beforeLoans.map((row) => [String(row['_id']), row['total']]));
  const oldRepaymentsByUser = new Map(beforeRepayments.map((row) => [String(row['_id']), row['total']]));
  const userIds = new Set([...oldLoansByUser.keys(), ...oldRepaymentsByUser.keys(), ...after.map((row) => String(row['_id']))]);
  for (const userId of userIds) {
    const newTotals = after.find((row) => String(row['_id']) === userId);
    console.log(`${userId} before loans=${oldLoansByUser.get(userId) ?? 0} repayments=${oldRepaymentsByUser.get(userId) ?? 0} after gave=${newTotals?.['gave'] ?? 0} received=${newTotals?.['received'] ?? 0}`);
  }
  await disconnectDatabase();
}

run().catch(async (error: unknown) => {
  console.error(error);
  await disconnectDatabase();
  process.exitCode = 1;
});
