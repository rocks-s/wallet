import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { GraphQLModule } from '@nestjs/graphql';
import { AppResolver } from './app.resolver.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { BalanceCacheService } from './wallet/balance-cache.service.js';
import { AccountLockService } from './wallet/account-lock.service.js';
import { WalletService } from './wallet/wallet.service.js';
import { GetUserHandler } from './wallet/queries/get-user.handler.js';
import {
  DepositHandler,
  TransferHandler,
  WithdrawHandler,
} from './wallet/commands/wallet.handlers.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      playground: false,
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
    }),
    PrismaModule,
    CqrsModule,
  ],
  providers: [
    AppResolver,
    BalanceCacheService,
    AccountLockService,
    WalletService,
    GetUserHandler,
    DepositHandler,
    TransferHandler,
    WithdrawHandler,
  ],
})
export class AppModule {}
