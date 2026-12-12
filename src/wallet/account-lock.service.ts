import { Injectable } from '@nestjs/common';

@Injectable()
export class AccountLockService {
  private readonly tails = new Map<number, Promise<void>>();

  async withLock<T>(
    accountIds: number[],
    operation: () => Promise<T>,
  ): Promise<T> {
    const ids = [...new Set(accountIds)].sort((a, b) => a - b);
    await Promise.all(ids.map((id) => this.tails.get(id) ?? Promise.resolve()));

    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const previous = ids.map((id) => this.tails.get(id) ?? Promise.resolve());
    ids.forEach((id) => this.tails.set(id, gate));

    try {
      await Promise.all(previous);
      return await operation();
    } finally {
      release();
      ids.forEach((id) => {
        if (this.tails.get(id) === gate) this.tails.delete(id);
      });
    }
  }
}
