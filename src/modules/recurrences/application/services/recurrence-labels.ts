import { translateOrFallback } from '@shared/application/i18n';
import type { RecurrenceFrequency } from '../../domain/enums/recurrence-frequency.enum';
import type { RecurrenceState } from '../../domain/enums/recurrence-state.enum';
import { RecurrenceType } from '../../domain/enums/recurrence-type.enum';

export function recurrenceTypeLabel(
  type: RecurrenceType,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    type === RecurrenceType.INVESTMENT_CONTRIBUTION
      ? `recurrences.type.${type.toLowerCase()}`
      : `transactions.type.${type.toLowerCase()}`,
    type,
  );
}

export function recurrenceFrequencyLabel(
  frequency: RecurrenceFrequency,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `recurrences.frequency.${frequency.toLowerCase()}`,
    frequency,
  );
}

export function recurrenceStateLabel(
  state: RecurrenceState,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `recurrences.state.${state.toLowerCase()}`,
    state,
  );
}
