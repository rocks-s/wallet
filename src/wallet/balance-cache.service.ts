import { Injectable } from '@nestjs/common';

interface CachedBalance {
  balance: number;
  available: number;
  expiresAt: number;
}

@Injectable()
export class BalanceCacheService {
  private readonly cache = new Map<number, CachedBalance>();

  get(accountId: number): { balance: number; available: number } | undefined {
    const entry = this.cache.get(accountId);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(accountId);
      return undefined;
    }
    return { balance: entry.balance, available: entry.available };
  }

  set(accountId: number, balance: number, available: number): void {
    this.cache.set(accountId, {
      balance,
      available,
      expiresAt: Date.now() + 30_000,
    });
  }

  invalidate(accountId: number): void {
    this.cache.delete(accountId);
  }
}
