import { ICommand } from '@nestjs/cqrs';

export class DepositCommand implements ICommand {
  constructor(
    public readonly accountId: number,
    public readonly amount: number,
  ) {}
}

export class WithdrawCommand implements ICommand {
  constructor(
    public readonly accountId: number,
    public readonly amount: number,
  ) {}
}

export class TransferCommand implements ICommand {
  constructor(
    public readonly fromAccountId: number,
    public readonly toAccountId: number,
    public readonly amount: number,
  ) {}
}
