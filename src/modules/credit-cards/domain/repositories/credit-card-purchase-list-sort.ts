import type { ListSort } from '@shared/domain/sorting/list-sort';

export const CREDIT_CARD_PURCHASE_SORT_FIELDS = [
  'purchaseDate',
  'description',
  'card',
  'category',
  'amount',
] as const;

export type CreditCardPurchaseListSort = ListSort<
  (typeof CREDIT_CARD_PURCHASE_SORT_FIELDS)[number]
>;
