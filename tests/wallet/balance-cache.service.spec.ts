import { BalanceCacheService } from '../../src/wallet/balance-cache.service.js';

describe('BalanceCacheService', () => {
  it('stores and invalidates account balances', () => {
    const cache = new BalanceCacheService();
    cache.set(101, 1200.5, 1100.5);
    expect(cache.get(101)).toEqual({ balance: 1200.5, available: 1100.5 });

    cache.invalidate(101);
    expect(cache.get(101)).toBeUndefined();
  });
});
