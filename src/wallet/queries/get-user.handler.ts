import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { WalletService } from '../wallet.service.js';
import { GetUserQuery } from './get-user.query.js';

@QueryHandler(GetUserQuery)
export class GetUserHandler implements IQueryHandler<GetUserQuery> {
  constructor(private readonly wallet: WalletService) {}

  execute(query: GetUserQuery) {
    return this.wallet.getUser(query.name);
  }
}
