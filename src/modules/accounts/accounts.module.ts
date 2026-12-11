import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoreReportsModule } from '@core/reports';
import { ACCOUNT_LEDGERS } from './application/ports/account-ledger.port';
import { AccountDeletionGuards } from './application/services/account-deletion-guards';
import { AccountLedgers } from './application/services/account-ledgers';
import { CreateAccountUseCase } from './application/use-cases/create-account.use-case';
import { DeleteAccountUseCase } from './application/use-cases/delete-account.use-case';
import { GenerateAccountsReportUseCase } from './application/use-cases/generate-accounts-report.use-case';
import { GetAccountUseCase } from './application/use-cases/get-account.use-case';
import { ListAccountsUseCase } from './application/use-cases/list-accounts.use-case';
import { UpdateAccountStatusUseCase } from './application/use-cases/update-account-status.use-case';
import { UpdateAccountUseCase } from './application/use-cases/update-account.use-case';
import { ACCOUNT_REPOSITORY } from './domain/repositories/account.repository';
import { AccountOrmEntity } from './infrastructure/persistence/entities/account.orm-entity';
import { TypeOrmAccountRepository } from './infrastructure/persistence/repositories/typeorm-account.repository';
import { AccountsController } from './presentation/controllers/accounts.controller';
import { AccountsReportsController } from './presentation/controllers/accounts-reports.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AccountOrmEntity]), CoreReportsModule],
  controllers: [AccountsReportsController, AccountsController],
  providers: [
    { provide: ACCOUNT_REPOSITORY, useClass: TypeOrmAccountRepository },
    { provide: ACCOUNT_LEDGERS, useClass: AccountLedgers },
    AccountDeletionGuards,
    ListAccountsUseCase,
    GenerateAccountsReportUseCase,
    GetAccountUseCase,
    CreateAccountUseCase,
    UpdateAccountUseCase,
    UpdateAccountStatusUseCase,
    DeleteAccountUseCase,
  ],
  exports: [ACCOUNT_REPOSITORY, ACCOUNT_LEDGERS, AccountDeletionGuards],
})
export class AccountsModule {}
