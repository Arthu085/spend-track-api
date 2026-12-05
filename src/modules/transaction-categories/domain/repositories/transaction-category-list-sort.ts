import type { ListSort } from '@shared/domain/sorting/list-sort';

export const TRANSACTION_CATEGORY_SORT_FIELDS = [
  'name',
  'scope',
  'status',
] as const;

export type TransactionCategoryListSort = ListSort<
  (typeof TRANSACTION_CATEGORY_SORT_FIELDS)[number]
>;
