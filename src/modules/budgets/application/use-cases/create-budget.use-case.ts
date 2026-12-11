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
import { BudgetAlreadyExistsError } from '../../domain/errors/budget-already-exists.error';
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
export class CreateBudgetUseCase {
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

    const created = await this.transactionManager.runInTransaction(async () => {
      if (await this.budgetRepository.findByMonth(input.ownerId, month)) {
        throw new BudgetAlreadyExistsError();
      }

      const values = await resolveBudgetValues(
        this.transactionCategoryRepository,
        input,
        [],
      );

      return this.budgetRepository.create(input.ownerId, month, values);
    });

    return toMonthlyBudget(period, created);
  }
}
