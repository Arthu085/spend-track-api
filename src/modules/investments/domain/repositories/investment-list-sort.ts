import type { ListSort } from '@shared/domain/sorting/list-sort';

export const INVESTMENT_SORT_FIELDS = ['name', 'type', 'status'] as const;

export type InvestmentListSort = ListSort<
  (typeof INVESTMENT_SORT_FIELDS)[number]
>;
