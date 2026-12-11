import { translateOrFallback } from '@shared/application/i18n';
import type { TransactionState } from '../../domain/enums/transaction-state.enum';
import type { TransactionType } from '../../domain/enums/transaction-type.enum';

export function transactionTypeLabel(
  type: TransactionType,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `transactions.type.${type.toLowerCase()}`,
    type,
  );
}

export function transactionStateLabel(
  state: TransactionState,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `transactions.state.${state.toLowerCase()}`,
    state,
  );
}
