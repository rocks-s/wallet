import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { BalanceCacheService } from './balance-cache.service.js';
import { AccountLockService } from './account-lock.service.js';
import {
  AccountType,
  MonthlyStatsType,
  TransactionType,
  UserType,
} from './wallet.types.js';

interface WalletTransaction {
  id: number;
  accountFromId: number | null;
  accountToId: number | null;
  amount: number;
  status: 'HELD' | 'COMPLETED' | 'FAILED';
  parentId: number | null;
  createdAt: Date;
}

const roundMoney = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: BalanceCacheService,
    private readonly locks: AccountLockService,
  ) {}

  async getUser(name: string): Promise<UserType> {
    const user = await this.prisma.user.findFirst({
      where: { name },
      include: {
        accounts: {
          include: {
            outgoing: true,
            incoming: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundException(`User "${name}" was not found`);

    const accounts = user.accounts.map((account) => this.buildAccount(account));
    const monthlyStats = this.buildMonthlyStats(user.accounts);

    return {
      id: user.id,
      name: user.name,
      accounts,
      monthlyStats,
    };
  }

  async deposit(accountId: number, amount: number) {
    this.validateAmount(amount);
    return this.locks.withLock([accountId], async () => {
      const account = await this.prisma.account.findUnique({
        where: { id: accountId },
      });
      if (!account)
        throw new NotFoundException(`Account ${accountId} was not found`);
      const transaction = await this.prisma.transaction.create({
        data: {
          accountToId: accountId,
          amount: roundMoney(amount),
          status: 'COMPLETED',
          createdAt: new Date(),
        },
      });
      this.cache.invalidate(accountId);
      return transaction;
    });
  }

  async withdraw(accountId: number, amount: number) {
    this.validateAmount(amount);
    return this.locks.withLock([accountId], async () => {
      const account = await this.prisma.account.findUnique({
        where: { id: accountId },
      });
      if (!account)
        throw new NotFoundException(`Account ${accountId} was not found`);
      const balance = await this.calculateBalance(accountId);
      if (balance < roundMoney(amount))
        throw new Error(`Insufficient funds in account ${accountId}`);
      const transaction = await this.prisma.transaction.create({
        data: {
          accountFromId: accountId,
          amount: roundMoney(amount),
          status: 'COMPLETED',
          createdAt: new Date(),
        },
      });
      this.cache.invalidate(accountId);
      return transaction;
    });
  }

  async transfer(fromAccountId: number, toAccountId: number, amount: number) {
    this.validateAmount(amount);
    if (fromAccountId === toAccountId)
      throw new Error('Cannot transfer to the same account');
    return this.locks.withLock([fromAccountId, toAccountId], async () => {
      const [from, to] = await Promise.all([
        this.prisma.account.findUnique({ where: { id: fromAccountId } }),
        this.prisma.account.findUnique({ where: { id: toAccountId } }),
      ]);
      if (!from)
        throw new NotFoundException(`Account ${fromAccountId} was not found`);
      if (!to)
        throw new NotFoundException(`Account ${toAccountId} was not found`);
      if (from.currency !== to.currency)
        throw new Error('Transfers require accounts with the same currency');
      const balance = await this.calculateBalance(fromAccountId);
      if (balance < roundMoney(amount))
        throw new Error(`Insufficient funds in account ${fromAccountId}`);
      const transaction = await this.prisma.transaction.create({
        data: {
          accountFromId: fromAccountId,
          accountToId: toAccountId,
          amount: roundMoney(amount),
          status: 'COMPLETED',
          createdAt: new Date(),
        },
      });
      this.cache.invalidate(fromAccountId);
      this.cache.invalidate(toAccountId);
      return transaction;
    });
  }

  private validateAmount(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0)
      throw new Error('Amount must be a positive number');
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
      throw new Error('Amount must have at most two decimal places');
    }
  }

  private async calculateBalance(accountId: number): Promise<number> {
    const cached = this.cache.get(accountId);
    if (cached) return cached.balance;

    const transactions = await this.prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        OR: [{ accountFromId: accountId }, { accountToId: accountId }],
      },
      select: { accountFromId: true, accountToId: true, amount: true },
    });

    let balance = 0;
    for (const transaction of transactions) {
      if (transaction.accountToId === accountId) balance += transaction.amount;
      if (transaction.accountFromId === accountId)
        balance -= transaction.amount;
    }
    const value = roundMoney(balance);
    this.cache.set(accountId, value, value);
    return value;
  }

  private buildAccount(account: {
    id: number;
    currency: string;
    outgoing: WalletTransaction[];
    incoming: WalletTransaction[];
  }): AccountType {
    const all = [...account.incoming, ...account.outgoing];
    const transactionsById = new Map<number, TransactionType>();
    for (const transaction of all) {
      if (!transactionsById.has(transaction.id)) {
        transactionsById.set(transaction.id, {
          id: transaction.id,
          amount: roundMoney(transaction.amount),
          status: transaction.status,
          accountFromId: transaction.accountFromId,
          accountToId: transaction.accountToId,
          createdAt: transaction.createdAt,
        });
      }
    }

    let balance = 0;
    for (const transaction of all) {
      if (transaction.status !== 'COMPLETED') continue;
      if (transaction.accountToId === account.id) balance += transaction.amount;
      if (transaction.accountFromId === account.id)
        balance -= transaction.amount;
    }
    balance = roundMoney(balance);

    const resolvedParents = new Set(
      all
        .filter((transaction) => transaction.parentId !== null)
        .map((transaction) => transaction.parentId as number),
    );
    let outgoingHeld = 0;
    for (const transaction of account.outgoing) {
      if (
        transaction.status === 'HELD' &&
        !resolvedParents.has(transaction.id)
      ) {
        outgoingHeld += transaction.amount;
      }
    }
    const available = roundMoney(balance - outgoingHeld);

    const cached = this.cache.get(account.id);
    if (!cached) this.cache.set(account.id, balance, available);

    return {
      id: account.id,
      currency: account.currency,
      balance,
      available,
      transactions: [...transactionsById.values()].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      ),
    };
  }

  private buildMonthlyStats(
    accounts: Array<{
      id: number;
      outgoing: WalletTransaction[];
      incoming: WalletTransaction[];
    }>,
  ): MonthlyStatsType[] {
    const stats = new Map<
      string,
      { income: number; expense: number; ids: Set<number> }
    >();

    for (const account of accounts) {
      const all = [...account.incoming, ...account.outgoing];
      const seen = new Set<number>();
      for (const transaction of all) {
        if (transaction.status !== 'COMPLETED' || seen.has(transaction.id))
          continue;
        seen.add(transaction.id);
        const month = transaction.createdAt.toISOString().slice(0, 7);
        const entry = stats.get(month) ?? {
          income: 0,
          expense: 0,
          ids: new Set<number>(),
        };
        if (transaction.accountToId === account.id)
          entry.income += transaction.amount;
        if (transaction.accountFromId === account.id)
          entry.expense += transaction.amount;
        entry.ids.add(transaction.id);
        stats.set(month, entry);
      }
    }

    return [...stats.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([month, values]) => ({
        month,
        income: roundMoney(values.income),
        expense: roundMoney(values.expense),
        count: values.ids.size,
      }));
  }
}
