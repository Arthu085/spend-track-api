import type { ListSort } from '@shared/domain/sorting/list-sort';

export const TRANSACTION_SORT_FIELDS = [
  'date',
  'description',
  'type',
  'category',
  'account',
  'state',
  'amount',
] as const;

export type TransactionListSort = ListSort<
  (typeof TRANSACTION_SORT_FIELDS)[number]
>;
