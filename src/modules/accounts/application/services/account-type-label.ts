import { translateOrFallback } from '@shared/application/i18n';
import type { AccountType } from '../../domain/enums/account-type.enum';

export function accountTypeLabel(
  type: AccountType,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `accounts.type.${type.toLowerCase()}`,
    type,
  );
}
