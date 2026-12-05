import type { ListSort } from '@shared/domain/sorting/list-sort';

export const ACCOUNT_SORT_FIELDS = [
  'name',
  'type',
  'openingBalance',
  'status',
] as const;

export type AccountListSort = ListSort<(typeof ACCOUNT_SORT_FIELDS)[number]>;
