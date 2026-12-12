import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Int, Float } from '@nestjs/graphql';
import {
  DepositCommand,
  TransferCommand,
  WithdrawCommand,
} from './wallet/commands/wallet.commands.js';
import { GetUserQuery } from './wallet/queries/get-user.query.js';
import { DepositInput, TransferInput } from './wallet/wallet.inputs.js';
import { TransactionType, UserType } from './wallet/wallet.types.js';

@Resolver()
export class AppResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => String)
  ping(): string {
    return 'pong';
  }

  @Query(() => UserType)
  user(@Args('name') name: string): Promise<UserType> {
    return this.queryBus.execute(new GetUserQuery(name));
  }

  @Mutation(() => TransactionType)
  deposit(
    @Args('accountId', { nullable: true, type: () => Int })
    accountId: number | undefined,
    @Args('amount', { nullable: true, type: () => Float })
    amount: number | undefined,
    @Args('input', { nullable: true, type: () => DepositInput })
    input: DepositInput | undefined,
  ) {
    const resolvedAccountId =
      accountId ?? input?.accountId ?? input?.account_id;
    const resolvedAmount = amount ?? input?.amount;
    if (resolvedAccountId === undefined || resolvedAmount === undefined) {
      throw new Error('accountId and amount are required');
    }
    return this.commandBus.execute(
      new DepositCommand(resolvedAccountId, resolvedAmount),
    );
  }

  @Mutation(() => TransactionType)
  withdraw(
    @Args('accountId', { nullable: true, type: () => Int })
    accountId: number | undefined,
    @Args('amount', { nullable: true, type: () => Float })
    amount: number | undefined,
    @Args('input', { nullable: true, type: () => DepositInput })
    input: DepositInput | undefined,
  ) {
    const resolvedAccountId =
      accountId ?? input?.accountId ?? input?.account_id;
    const resolvedAmount = amount ?? input?.amount;
    if (resolvedAccountId === undefined || resolvedAmount === undefined) {
      throw new Error('accountId and amount are required');
    }
    return this.commandBus.execute(
      new WithdrawCommand(resolvedAccountId, resolvedAmount),
    );
  }

  @Mutation(() => TransactionType)
  transfer(
    @Args('fromAccountId', { nullable: true, type: () => Int })
    fromAccountId: number | undefined,
    @Args('toAccountId', { nullable: true, type: () => Int })
    toAccountId: number | undefined,
    @Args('amount', { nullable: true, type: () => Float })
    amount: number | undefined,
    @Args('input', { nullable: true, type: () => TransferInput })
    input: TransferInput | undefined,
  ) {
    const resolvedFrom =
      fromAccountId ?? input?.fromAccountId ?? input?.accountFromId;
    const resolvedTo = toAccountId ?? input?.toAccountId ?? input?.accountToId;
    const resolvedAmount = amount ?? input?.amount;
    if (
      resolvedFrom === undefined ||
      resolvedTo === undefined ||
      resolvedAmount === undefined
    ) {
      throw new Error('fromAccountId, toAccountId and amount are required');
    }
    return this.commandBus.execute(
      new TransferCommand(resolvedFrom, resolvedTo, resolvedAmount),
    );
  }
}
