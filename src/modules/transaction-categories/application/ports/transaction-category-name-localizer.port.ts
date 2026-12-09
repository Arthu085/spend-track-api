import type { TransactionCategoryEntity } from '../../domain/entities/transaction-category.entity';

export type TransactionCategoryNameLocalizer = (
  category: Pick<TransactionCategoryEntity, 'code' | 'name'>,
) => string;
