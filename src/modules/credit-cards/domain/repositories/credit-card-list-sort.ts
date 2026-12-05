import type { ListSort } from '@shared/domain/sorting/list-sort';

export const CREDIT_CARD_SORT_FIELDS = [
  'name',
  'creditLimit',
  'status',
] as const;

export type CreditCardListSort = ListSort<
  (typeof CREDIT_CARD_SORT_FIELDS)[number]
>;
