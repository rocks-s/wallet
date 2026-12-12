import { Field, Float, InputType, Int } from '@nestjs/graphql';

@InputType()
export class DepositInput {
  @Field(() => Int, { nullable: true })
  accountId?: number;

  @Field(() => Int, { nullable: true })
  account_id?: number;

  @Field(() => Float)
  amount!: number;
}

@InputType()
export class TransferInput {
  @Field(() => Int, { nullable: true })
  fromAccountId?: number;

  @Field(() => Int, { nullable: true })
  accountFromId?: number;

  @Field(() => Int, { nullable: true })
  toAccountId?: number;

  @Field(() => Int, { nullable: true })
  accountToId?: number;

  @Field(() => Float)
  amount!: number;
}
