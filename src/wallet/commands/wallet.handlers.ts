import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { WalletService } from '../wallet.service.js';
import {
  DepositCommand,
  TransferCommand,
  WithdrawCommand,
} from './wallet.commands.js';

@CommandHandler(DepositCommand)
export class DepositHandler implements ICommandHandler<DepositCommand> {
  constructor(private readonly wallet: WalletService) {}
  execute(command: DepositCommand) {
    return this.wallet.deposit(command.accountId, command.amount);
  }
}

@CommandHandler(WithdrawCommand)
export class WithdrawHandler implements ICommandHandler<WithdrawCommand> {
  constructor(private readonly wallet: WalletService) {}
  execute(command: WithdrawCommand) {
    return this.wallet.withdraw(command.accountId, command.amount);
  }
}

@CommandHandler(TransferCommand)
export class TransferHandler implements ICommandHandler<TransferCommand> {
  constructor(private readonly wallet: WalletService) {}
  execute(command: TransferCommand) {
    return this.wallet.transfer(
      command.fromAccountId,
      command.toAccountId,
      command.amount,
    );
  }
}
