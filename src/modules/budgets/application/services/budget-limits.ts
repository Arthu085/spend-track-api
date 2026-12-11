import {
  InactiveTransactionCategoryError,
  TransactionCategoryKind,
  findVisibleTransactionCategory,
  type TransactionCategoryEntity,
  type TransactionCategoryRepository,
} from '@modules/transaction-categories';
import type { MonthRef } from '@shared/domain/calendar';
import { assertRecordActive } from '@shared/domain/policies';
import { BudgetCategoryNotExpenseError } from '../../domain/errors/budget-category-not-expense.error';
import { EmptyBudgetError } from '../../domain/errors/empty-budget.error';
import type {
  BudgetCategoryLimit,
  BudgetValues,
  StoredBudget,
} from '../../domain/repositories/budget.repository';
import type {
  BudgetMonthInput,
  MonthlyBudget,
} from '../use-cases/get-budget.use-case';

export interface SaveBudgetInput extends BudgetMonthInput {
  totalLimit: number | null;
  categoryLimits: Array<{ categoryUuid: string; limit: number }>;
}

export function assertBudgetHasLimits(input: SaveBudgetInput): void {
  if (input.totalLimit === null && input.categoryLimits.length === 0) {
    throw new EmptyBudgetError();
  }
}

export async function resolveBudgetValues(
  transactionCategoryRepository: TransactionCategoryRepository,
  input: SaveBudgetInput,
  currentLimits: BudgetCategoryLimit[],
): Promise<BudgetValues> {
  const budgeted = new Map(
    currentLimits.map(({ category }) => [category.uuid, category]),
  );

  const categoryLimits: BudgetCategoryLimit[] = [];

  for (const entry of input.categoryLimits) {
    categoryLimits.push({
      category:
        budgeted.get(entry.categoryUuid) ??
        (await findBudgetableCategory(
          transactionCategoryRepository,
          entry.categoryUuid,
          input.ownerId,
        )),
      limit: entry.limit,
    });
  }

  return { totalLimit: input.totalLimit, categoryLimits };
}

export function toMonthlyBudget(
  period: MonthRef,
  stored: StoredBudget,
): MonthlyBudget {
  return {
    period,
    totalLimit: stored.totalLimit,
    categoryLimits: stored.categoryLimits,
    updatedAt: stored.updatedAt,
  };
}

async function findBudgetableCategory(
  transactionCategoryRepository: TransactionCategoryRepository,
  uuid: string,
  ownerId: number,
): Promise<TransactionCategoryEntity> {
  const category = await findVisibleTransactionCategory(
    transactionCategoryRepository,
    uuid,
    ownerId,
  );

  if (category.kind !== TransactionCategoryKind.EXPENSE) {
    throw new BudgetCategoryNotExpenseError();
  }

  assertRecordActive(category, new InactiveTransactionCategoryError());

  return category;
}
