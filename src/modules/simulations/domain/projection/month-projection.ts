import { TransactionType, type TransactionEntity } from '@modules/transactions';
import { firstDayOf, monthOf } from '@shared/domain/calendar';

export interface MonthFlows {
  income: number;
  expenses: number;
  creditCards: number;
  investments: number;
  transfers: number;
}

export interface MonthFigures extends MonthFlows {
  opening: number;
  result: number;
  closing: number;
}

export const EMPTY_FLOWS: MonthFlows = {
  income: 0,
  expenses: 0,
  creditCards: 0,
  investments: 0,
  transfers: 0,
};

export function addFlows(
  left: MonthFlows,
  right: Partial<MonthFlows>,
): MonthFlows {
  return {
    income: left.income + (right.income ?? 0),
    expenses: left.expenses + (right.expenses ?? 0),
    creditCards: left.creditCards + (right.creditCards ?? 0),
    investments: left.investments + (right.investments ?? 0),
    transfers: left.transfers + (right.transfers ?? 0),
  };
}

export function monthlyChanges(cumulative: readonly number[]): number[] {
  return cumulative.map((total, index) =>
    index === 0 ? total : total - cumulative[index - 1],
  );
}

export function projectMonths(
  openingBalance: number,
  flows: readonly MonthFlows[],
): MonthFigures[] {
  let opening = openingBalance;

  return flows.map((month) => {
    const result =
      month.income -
      month.expenses -
      month.creditCards -
      month.investments +
      month.transfers;

    const figures = { ...month, opening, result, closing: opening + result };

    opening = figures.closing;

    return figures;
  });
}

function flowsOf(
  transaction: TransactionEntity,
  accountIds: ReadonlySet<number>,
): Partial<MonthFlows> {
  const { type, amount, account, destinationAccount } = transaction;
  const leaves = accountIds.has(account.id);

  switch (type) {
    case TransactionType.INCOME:
      return { income: leaves ? amount : 0 };
    case TransactionType.EXPENSE:
      return { expenses: leaves ? amount : 0 };
    case TransactionType.TRANSFER: {
      const arrives =
        destinationAccount !== null && accountIds.has(destinationAccount.id);

      return { transfers: (arrives ? amount : 0) - (leaves ? amount : 0) };
    }
  }
}

export function transactionFlowsByMonth(
  transactions: readonly TransactionEntity[],
  accountIds: ReadonlySet<number>,
  months: readonly string[],
): MonthFlows[] {
  const byMonth = new Map(months.map((month) => [month, EMPTY_FLOWS]));

  for (const transaction of transactions) {
    const month = firstDayOf(monthOf(transaction.date));
    const target = month < months[0] ? months[0] : month;
    const flows = byMonth.get(target);

    if (flows) {
      byMonth.set(target, addFlows(flows, flowsOf(transaction, accountIds)));
    }
  }

  return [...byMonth.values()];
}
