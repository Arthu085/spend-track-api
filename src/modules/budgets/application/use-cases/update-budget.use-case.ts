import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_CATEGORY_REPOSITORY,
  type TransactionCategoryRepository,
} from '@modules/transaction-categories';
import {
  TRANSACTION_MANAGER,
  type TransactionManagerPort,
} from '@shared/application/ports';
import { firstDayOf } from '@shared/domain/calendar';
import { BudgetNotFoundError } from '../../domain/errors/budget-not-found.error';
import {
  BUDGET_REPOSITORY,
  type BudgetRepository,
} from '../../domain/repositories/budget.repository';
import {
  assertBudgetHasLimits,
  resolveBudgetValues,
  toMonthlyBudget,
  type SaveBudgetInput,
} from '../services/budget-limits';
import type { MonthlyBudget } from './get-budget.use-case';

@Injectable()
export class UpdateBudgetUseCase {
  constructor(
    @Inject(BUDGET_REPOSITORY)
    private readonly budgetRepository: BudgetRepository,
    @Inject(TRANSACTION_CATEGORY_REPOSITORY)
    private readonly transactionCategoryRepository: TransactionCategoryRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: TransactionManagerPort,
  ) {}

  async execute(input: SaveBudgetInput): Promise<MonthlyBudget> {
    assertBudgetHasLimits(input);

    const period = { year: input.year, month: input.month };
    const month = firstDayOf(period);

    const replaced = await this.transactionManager.runInTransaction(
      async () => {
        const stored = await this.budgetRepository.findByMonthForUpdate(
          input.ownerId,
          month,
        );

        if (!stored) {
          throw new BudgetNotFoundError();
        }

        const values = await resolveBudgetValues(
          this.transactionCategoryRepository,
          input,
          stored.categoryLimits,
        );

        return this.budgetRepository.replace(input.ownerId, month, values);
      },
    );

    return toMonthlyBudget(period, replaced);
  }
}
