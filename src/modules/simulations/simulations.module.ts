import { Module } from '@nestjs/common';
import { AccountsModule } from '@modules/accounts/accounts.module';
import { CreditCardsModule } from '@modules/credit-cards/credit-cards.module';
import { InvestmentsModule } from '@modules/investments/investments.module';
import { RecurrencesModule } from '@modules/recurrences/recurrences.module';
import { TransactionsModule } from '@modules/transactions/transactions.module';
import { SimulatedEntries } from './application/services/simulated-entries';
import { SimulateMonthsUseCase } from './application/use-cases/simulate-months.use-case';
import { SimulationsController } from './presentation/controllers/simulations.controller';

@Module({
  imports: [
    AccountsModule,
    CreditCardsModule,
    InvestmentsModule,
    RecurrencesModule,
    TransactionsModule,
  ],
  controllers: [SimulationsController],
  providers: [SimulatedEntries, SimulateMonthsUseCase],
})
export class SimulationsModule {}
