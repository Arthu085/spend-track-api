import type { ListSort } from '@shared/domain/sorting/list-sort';

export const RECURRENCE_SORT_FIELDS = [
  'description',
  'type',
  'amount',
  'state',
] as const;

export type RecurrenceListSort = ListSort<
  (typeof RECURRENCE_SORT_FIELDS)[number]
>;
