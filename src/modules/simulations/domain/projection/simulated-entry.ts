import type { CreditCardEntity } from '@modules/credit-cards';
import { SimulatedItemType } from '../enums/simulated-item-type.enum';
import type { MonthFlows } from './month-projection';

export interface SimulatedInstallment {
  number: number;
  count: number;
}

export interface SimulatedEntry {
  item: number;
  type: SimulatedItemType;
  description: string;
  month: string;
  amount: number;
  installment: SimulatedInstallment | null;
  card: CreditCardEntity | null;
}

export interface SimulatedMonthEntry {
  type: SimulatedItemType;
  description: string;
  amount: number;
  occurrences: number;
  installment: SimulatedInstallment | null;
}

export interface RemainingInstallments {
  description: string;
  installments: number;
  amount: number;
}

export function flowOf({
  type,
  card,
  amount,
}: SimulatedEntry): Partial<MonthFlows> {
  if (card !== null) {
    return { creditCards: amount };
  }

  switch (type) {
    case SimulatedItemType.INCOME:
      return { income: amount };
    case SimulatedItemType.INVESTMENT:
      return { investments: amount };
    default:
      return { expenses: amount };
  }
}

function groupByItem(entries: readonly SimulatedEntry[]): SimulatedEntry[][] {
  const byItem = new Map<number, SimulatedEntry[]>();

  for (const entry of entries) {
    byItem.set(entry.item, [...(byItem.get(entry.item) ?? []), entry]);
  }

  return [...byItem.values()];
}

const totalOf = (entries: readonly SimulatedEntry[]): number =>
  entries.reduce((total, { amount }) => total + amount, 0);

export function entriesOfMonth(
  entries: readonly SimulatedEntry[],
  month: string,
): SimulatedMonthEntry[] {
  return groupByItem(entries.filter((entry) => entry.month === month)).map(
    (occurrences) => ({
      type: occurrences[0].type,
      description: occurrences[0].description,
      amount: totalOf(occurrences),
      occurrences: occurrences.length,
      installment: occurrences[0].installment,
    }),
  );
}

export function installmentsAfter(
  entries: readonly SimulatedEntry[],
  lastMonth: string,
): RemainingInstallments[] {
  return groupByItem(
    entries.filter(
      ({ month, installment }) => installment !== null && month > lastMonth,
    ),
  ).map((installments) => ({
    description: installments[0].description,
    installments: installments.length,
    amount: totalOf(installments),
  }));
}
