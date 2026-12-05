import type { ListSort } from '@shared/domain/sorting/list-sort';

export const INVESTMENT_MOVEMENT_SORT_FIELDS = [
  'date',
  'type',
  'amount',
  'state',
] as const;

export type InvestmentMovementListSort = ListSort<
  (typeof INVESTMENT_MOVEMENT_SORT_FIELDS)[number]
>;
