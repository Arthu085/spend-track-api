import type { Type } from '@nestjs/common';
import { AccountsModule } from '@modules/accounts/accounts.module';
import { BudgetsModule } from '@modules/budgets/budgets.module';
import { CreditCardsModule } from '@modules/credit-cards/credit-cards.module';
import { DashboardModule } from '@modules/dashboard/dashboard.module';
import { InvestmentsModule } from '@modules/investments/investments.module';
import { PreferencesModule } from '@modules/preferences/preferences.module';
import { RecurrencesModule } from '@modules/recurrences/recurrences.module';
import { SimulationsModule } from '@modules/simulations/simulations.module';
import { TransactionCategoriesModule } from '@modules/transaction-categories/transaction-categories.module';
import { TransactionsModule } from '@modules/transactions/transactions.module';
import { Action } from '@shared/domain/enums/action.enum';
import { Subject } from '@shared/domain/authorization/subject';
import { registeredRoutesOf } from '@test/support/http/registered-routes';

const FINANCIAL_MODULES: Array<[Type, Subject]> = [
  [AccountsModule, Subject.ACCOUNT],
  [TransactionsModule, Subject.TRANSACTION],
  [TransactionCategoriesModule, Subject.TRANSACTION_CATEGORY],
  [RecurrencesModule, Subject.RECURRENCE],
  [CreditCardsModule, Subject.CREDIT_CARD],
  [InvestmentsModule, Subject.INVESTMENT],
  [BudgetsModule, Subject.BUDGET],
  [DashboardModule, Subject.DASHBOARD],
];

const ACTIONS_BY_METHOD: Record<string, Action[]> = {
  GET: [Action.READ],
  POST: [Action.CREATE, Action.READ],
  PATCH: [Action.UPDATE, Action.READ],
  PUT: [Action.UPDATE, Action.READ],
  DELETE: [Action.DELETE, Action.READ],
};

describe('financial route ability policy', () => {
  const financialRoutes = FINANCIAL_MODULES.flatMap(([module, subject]) =>
    registeredRoutesOf(module).map((route) => ({ ...route, subject })),
  );

  it('covers every financial route', () => {
    expect(financialRoutes).toHaveLength(74);
  });

  it.each(financialRoutes.map((route) => [route.route, route]))(
    '%s requires the abilities of its HTTP method on its module subject',
    (_, { route, subject, abilities, isPublic }) => {
      const method = route.split(' ')[0];

      expect(isPublic).toBe(false);
      expect(abilities).toEqual(
        ACTIONS_BY_METHOD[method].map((action) => ({ action, subject })),
      );
    },
  );

  it('lets simulations, which store nothing, run with READ on the dashboard', () => {
    expect(
      registeredRoutesOf(SimulationsModule).map(({ abilities }) => abilities),
    ).toEqual([[{ action: Action.READ, subject: Subject.DASHBOARD }]]);
  });

  it('keeps preferences free of ability requirements', () => {
    const routes = registeredRoutesOf(PreferencesModule);

    expect(routes.length).toBeGreaterThan(0);
    expect(routes.every(({ abilities }) => abilities.length === 0)).toBe(true);
  });
});
