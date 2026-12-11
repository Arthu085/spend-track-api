import { translateOrFallback } from '@shared/application/i18n';
import type { TransactionCategoryEntity } from '../../domain/entities/transaction-category.entity';

export function transactionCategoryName(
  category: Pick<TransactionCategoryEntity, 'code' | 'name'>,
  translate: (key: string) => string,
): string {
  return category.code === null
    ? category.name
    : translateOrFallback(
        translate,
        `transaction_categories.global.${category.code.toLowerCase()}`,
        category.name,
      );
}
