import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { TransactionCategoryEntity } from '../entities/transaction-category.entity';
import { TransactionCategoryKind } from '../enums/transaction-category-kind.enum';
import { TransactionCategoryScope } from '../enums/transaction-category-scope.enum';
import type { TransactionCategoryListSort } from './transaction-category-list-sort';

export const TRANSACTION_CATEGORY_REPOSITORY = Symbol(
  'TRANSACTION_CATEGORY_REPOSITORY',
);

export interface PaginatedTransactionCategories {
  items: TransactionCategoryEntity[];
  total: number;
}

export interface TransactionCategoryNameFilter {
  term: string;
  globalIds: number[];
}

export interface TransactionCategoryListFilters {
  kind?: TransactionCategoryKind;
  scope?: TransactionCategoryScope;
  status?: RecordStatus;
  name?: TransactionCategoryNameFilter;
}

export interface TransactionCategoryRepository {
  findAllPaginatedVisibleTo(
    ownerId: number,
    offset: number,
    limit: number,
    filters?: TransactionCategoryListFilters,
    sort?: TransactionCategoryListSort,
  ): Promise<PaginatedTransactionCategories>;
  findAllGlobal(): Promise<TransactionCategoryEntity[]>;
  findVisibleByUuid(
    uuid: string,
    ownerId: number,
  ): Promise<TransactionCategoryEntity | null>;
  create(
    category: TransactionCategoryEntity,
  ): Promise<TransactionCategoryEntity>;
  update(
    category: TransactionCategoryEntity,
  ): Promise<TransactionCategoryEntity>;
  softDelete(category: TransactionCategoryEntity): Promise<void>;
}
