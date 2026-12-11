import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, type SelectQueryBuilder } from 'typeorm';
import {
  BaseTransactionalRepository,
  applyExactFilter,
  containsLikePattern,
} from '@shared/infrastructure/persistence';
import type { TransactionCategoryListSort } from '../../../domain/repositories/transaction-category-list-sort';
import { TransactionCategoryEntity } from '../../../domain/entities/transaction-category.entity';
import { TransactionCategoryScope } from '../../../domain/enums/transaction-category-scope.enum';
import type {
  TransactionCategoryListFilters,
  TransactionCategoryNameFilter,
  TransactionCategoryRepository,
  PaginatedTransactionCategories,
} from '../../../domain/repositories/transaction-category.repository';
import { TransactionCategoryOrmEntity } from '../entities/transaction-category.orm-entity';
import { TransactionCategoryMapper } from '../mappers/transaction-category.mapper';

const TRANSACTION_CATEGORY_SORT_COLUMNS = {
  name: 'category.name',
  scope: 'category.userId',
  status: 'category.status',
};

@Injectable()
export class TypeOrmTransactionCategoryRepository
  extends BaseTransactionalRepository<TransactionCategoryOrmEntity>
  implements TransactionCategoryRepository
{
  constructor(
    @InjectRepository(TransactionCategoryOrmEntity)
    repository: Repository<TransactionCategoryOrmEntity>,
  ) {
    super(repository);
  }

  async findAllPaginatedVisibleTo(
    ownerId: number,
    offset: number,
    limit: number,
    filters: TransactionCategoryListFilters = {},
    sort?: TransactionCategoryListSort,
  ): Promise<PaginatedTransactionCategories> {
    const qb = this.repository
      .createQueryBuilder('category')
      .orderBy('category.kind', 'ASC')
      .addOrderBy('category.name', 'ASC')
      .addOrderBy('category.id', 'ASC')
      .skip(offset)
      .take(limit);

    if (filters.scope === TransactionCategoryScope.GLOBAL) {
      qb.where('category.userId IS NULL');
    } else if (filters.scope === TransactionCategoryScope.PERSONAL) {
      qb.where('category.userId = :ownerId', { ownerId });
    } else {
      qb.where(
        new Brackets((visible) =>
          visible
            .where('category.userId IS NULL')
            .orWhere('category.userId = :ownerId', { ownerId }),
        ),
      );
    }

    if (sort?.sortBy) {
      const sortOrder = sort.sortOrder ?? 'ASC';

      qb.orderBy(
        TRANSACTION_CATEGORY_SORT_COLUMNS[sort.sortBy],
        sortOrder,
        sortOrder === 'ASC' ? 'NULLS FIRST' : 'NULLS LAST',
      ).addOrderBy('category.id', 'DESC');
    }

    applyExactFilter(qb, 'category.kind', 'kind', filters.kind);
    applyExactFilter(qb, 'category.status', 'status', filters.status);

    if (filters.name) {
      this.applyNameFilter(qb, filters.name);
    }

    const [rows, total] = await qb.getManyAndCount();

    return {
      items: rows.map((row) => TransactionCategoryMapper.toDomain(row)),
      total,
    };
  }

  async findAllGlobal(): Promise<TransactionCategoryEntity[]> {
    const rows = await this.repository
      .createQueryBuilder('category')
      .where('category.userId IS NULL')
      .orderBy('category.id', 'ASC')
      .getMany();

    return rows.map((row) => TransactionCategoryMapper.toDomain(row));
  }

  async findVisibleByUuid(
    uuid: string,
    ownerId: number,
  ): Promise<TransactionCategoryEntity | null> {
    const row = await this.repository
      .createQueryBuilder('category')
      .where('category.uuid = :uuid', { uuid })
      .andWhere(
        new Brackets((visible) =>
          visible
            .where('category.userId IS NULL')
            .orWhere('category.userId = :ownerId', { ownerId }),
        ),
      )
      .getOne();

    return row ? TransactionCategoryMapper.toDomain(row) : null;
  }

  async create(
    category: TransactionCategoryEntity,
  ): Promise<TransactionCategoryEntity> {
    return this.saveAndReload(category);
  }

  async update(
    category: TransactionCategoryEntity,
  ): Promise<TransactionCategoryEntity> {
    return this.saveAndReload(category);
  }

  async softDelete(category: TransactionCategoryEntity): Promise<void> {
    await this.repository.softDelete({ id: category.id });
  }

  private applyNameFilter(
    qb: SelectQueryBuilder<TransactionCategoryOrmEntity>,
    { term, globalIds }: TransactionCategoryNameFilter,
  ): void {
    qb.andWhere(
      new Brackets((match) => {
        match.where(
          new Brackets((personal) =>
            personal
              .where('category.userId IS NOT NULL')
              .andWhere('category.name ILIKE :name', {
                name: containsLikePattern(term),
              }),
          ),
        );

        if (globalIds.length > 0) {
          match.orWhere(
            new Brackets((global) =>
              global
                .where('category.userId IS NULL')
                .andWhere('category.id IN (:...globalIds)', { globalIds }),
            ),
          );
        }
      }),
    );
  }

  private async saveAndReload(
    category: TransactionCategoryEntity,
  ): Promise<TransactionCategoryEntity> {
    const saved = await this.repository.save(
      TransactionCategoryMapper.toOrm(category),
    );

    return TransactionCategoryMapper.toDomain(
      await this.repository.findOneOrFail({ where: { id: saved.id } }),
    );
  }
}
