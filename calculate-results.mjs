import fs from 'node:fs';

const sql = fs.readFileSync('prisma/migrations/20261201132417_data/migration.sql', 'utf8');
const users = new Map();
for (const match of sql.matchAll(/\(([1-9]\d*), '([^']+)'\)/g)) users.set(match[2], Number(match[1]));

const accounts = [];
for (const match of sql.matchAll(/\n  \((\d+), (\d+), '([A-Z]{3})'\)/g)) {
  accounts.push({ id: Number(match[1]), userId: Number(match[2]), currency: match[3] });
}

const transactions = [];
for (const match of sql.matchAll(/\n  \((\d+), ([^,]+), ([^,]+), ([^,]+), '([^']+)', ([^,]+), '([^']+)'\)/g)) {
  const parseId = (value) => value === 'NULL' ? null : Number(value);
  transactions.push({
    id: Number(match[1]),
    from: parseId(match[2]),
    to: parseId(match[3]),
    amount: Number(match[4]),
    status: match[5],
    parent: parseId(match[6]),
    createdAt: new Date(match[7]),
  });
}

for (const name of ['Alice', 'Bob', 'Charlie']) {
  const userId = users.get(name);
  const owned = accounts.filter((account) => account.userId === userId);
  const outputAccounts = [];

  for (const account of owned) {
    const all = transactions.filter((transaction) => transaction.from === account.id || transaction.to === account.id);
    let balance = 0;
    for (const transaction of all) {
      if (transaction.status !== 'COMPLETED') continue;
      if (transaction.to === account.id) balance += transaction.amount;
      if (transaction.from === account.id) balance -= transaction.amount;
    }
    balance = Math.round((balance + Number.EPSILON) * 100) / 100;

    const resolved = new Set(all.filter((transaction) => transaction.parent !== null).map((transaction) => transaction.parent));
    let held = 0;
    for (const transaction of all) {
      if (transaction.status === 'HELD' && !resolved.has(transaction.id) && transaction.from === account.id) held += transaction.amount;
    }

    outputAccounts.push({
      currency: account.currency,
      balance,
      available: Math.round((balance - held + Number.EPSILON) * 100) / 100,
      transactions: all.map((transaction) => ({ amount: transaction.amount, createdAt: transaction.createdAt.toISOString() })),
    });
  }

  const monthly = new Map();
  for (const account of owned) {
    for (const transaction of transactions) {
      if (transaction.status !== 'COMPLETED' || (transaction.from !== account.id && transaction.to !== account.id)) continue;
      const month = transaction.createdAt.toISOString().slice(0, 7);
      const entry = monthly.get(month) ?? { income: 0, expense: 0, ids: new Set() };
      if (transaction.to === account.id) entry.income += transaction.amount;
      if (transaction.from === account.id) entry.expense += transaction.amount;
      entry.ids.add(transaction.id);
      monthly.set(month, entry);
    }
  }

  const monthlyStats = [...monthly].sort(([left], [right]) => left.localeCompare(right)).map(([month, entry]) => ({
    month,
    income: Math.round((entry.income + Number.EPSILON) * 100) / 100,
    expense: Math.round((entry.expense + Number.EPSILON) * 100) / 100,
    count: entry.ids.size,
  }));

  console.log(`### ${name}`);
  console.log(JSON.stringify({ data: { user: { name, accounts: outputAccounts, monthlyStats } } }, null, 2));
}
