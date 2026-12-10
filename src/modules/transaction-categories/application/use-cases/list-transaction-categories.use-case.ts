import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@shared/application/dto';
import { normalizeTextFilter } from '@shared/application/filters';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { TransactionCategoryEntity } from '../../domain/entities/transaction-category.entity';
import { TransactionCategoryKind } from '../../domain/enums/transaction-category-kind.enum';
import { TransactionCategoryScope } from '../../domain/enums/transaction-category-scope.enum';
import type { TransactionCategoryListSort } from '../../domain/repositories/transaction-category-list-sort';
import {
  TRANSACTION_CATEGORY_REPOSITORY,
  type TransactionCategoryNameFilter,
  type TransactionCategoryRepository,
} from '../../domain/repositories/transaction-category.repository';
import type { TransactionCategoryNameLocalizer } from '../ports/transaction-category-name-localizer.port';

export interface ListTransactionCategoriesInput extends TransactionCategoryListSort {
  ownerId: number;
  page: number;
  limit: number;
  kind?: TransactionCategoryKind;
  scope?: TransactionCategoryScope;
  status?: RecordStatus;
  name?: string;
  localizeName: TransactionCategoryNameLocalizer;
}

const COMBINING_MARKS = /\p{M}/gu;

function foldText(value: string): string {
  return value.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

@Injectable()
export class ListTransactionCategoriesUseCase {
  constructor(
    @Inject(TRANSACTION_CATEGORY_REPOSITORY)
    private readonly transactionCategoryRepository: TransactionCategoryRepository,
  ) {}

  async execute(
    input: ListTransactionCategoriesInput,
  ): Promise<PaginatedResult<TransactionCategoryEntity>> {
    const { items, total } =
      await this.transactionCategoryRepository.findAllPaginatedVisibleTo(
        input.ownerId,
        (input.page - 1) * input.limit,
        input.limit,
        {
          kind: input.kind,
          scope: input.scope,
          status: input.status ?? RecordStatus.ACTIVE,
          name: await this.nameFilter(input),
        },
        { sortBy: input.sortBy, sortOrder: input.sortOrder },
      );

    return PaginatedResult.of(items, total, input.page, input.limit);
  }

  private async nameFilter(
    input: ListTransactionCategoriesInput,
  ): Promise<TransactionCategoryNameFilter | undefined> {
    const term = normalizeTextFilter(input.name);

    if (!term) {
      return undefined;
    }

    return {
      term,
      globalIds:
        input.scope === TransactionCategoryScope.PERSONAL
          ? []
          : await this.matchingGlobalIds(term, input.localizeName),
    };
  }

  private async matchingGlobalIds(
    term: string,
    localizeName: TransactionCategoryNameLocalizer,
  ): Promise<number[]> {
    const foldedTerm = foldText(term);
    const globals = await this.transactionCategoryRepository.findAllGlobal();

    return globals
      .filter((category) =>
        foldText(localizeName(category)).includes(foldedTerm),
      )
      .map((category) => category.id);
  }
}
