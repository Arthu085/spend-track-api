import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionCategoryMapper } from '@modules/transaction-categories/persistence';
import { formatMoney, parseMoney } from '@shared/domain/money';
import {
  BaseTransactionalRepository,
  isUniqueViolation,
} from '@shared/infrastructure/persistence';
import { BudgetAlreadyExistsError } from '../../../domain/errors/budget-already-exists.error';
import type {
  BudgetCategoryLimit,
  BudgetRepository,
  BudgetValues,
  StoredBudget,
} from '../../../domain/repositories/budget.repository';
import { BudgetCategoryLimitOrmEntity } from '../entities/budget-category-limit.orm-entity';
import { BudgetOrmEntity } from '../entities/budget.orm-entity';

const BUDGET_MONTH_UNIQUE_INDEX = 'uq_budgets_user_id_month';

function toAmount(value: number | null): string | null {
  return value === null ? null : formatMoney(value);
}

function toStored(orm: BudgetOrmEntity): StoredBudget {
  return {
    month: orm.month,
    totalLimit: orm.totalLimit === null ? null : parseMoney(orm.totalLimit),
    categoryLimits: (orm.categoryLimits ?? []).map((row) => {
      if (!row.category) {
        throw new Error('Budget category limit category must be loaded');
      }

      return {
        category: TransactionCategoryMapper.toDomain(row.category),
        limit: parseMoney(row.amount),
      };
    }),
    updatedAt: orm.updatedAt,
  };
}

@Injectable()
export class TypeOrmBudgetRepository
  extends BaseTransactionalRepository<BudgetOrmEntity>
  implements BudgetRepository
{
  constructor(
    @InjectRepository(BudgetOrmEntity)
    repository: Repository<BudgetOrmEntity>,
  ) {
    super(repository);
  }

  async findByMonth(
    ownerId: number,
    month: string,
  ): Promise<StoredBudget | null> {
    const row = await this.repository
      .createQueryBuilder('budget')
      .withDeleted()
      .leftJoinAndSelect('budget.categoryLimits', 'categoryLimit')
      .leftJoinAndSelect('categoryLimit.category', 'category')
      .where('budget.userId = :ownerId', { ownerId })
      .andWhere('budget.month = :month', { month })
      .orderBy('categoryLimit.id', 'ASC')
      .getOne();

    return row ? toStored(row) : null;
  }

  async findByMonthForUpdate(
    ownerId: number,
    month: string,
  ): Promise<StoredBudget | null> {
    await this.repository
      .createQueryBuilder('budget')
      .select('budget.id')
      .where('budget.userId = :ownerId', { ownerId })
      .andWhere('budget.month = :month', { month })
      .setLock('for_no_key_update')
      .getOne();

    return this.findByMonth(ownerId, month);
  }

  async create(
    ownerId: number,
    month: string,
    values: BudgetValues,
  ): Promise<StoredBudget> {
    try {
      await this.repository.insert({
        userId: ownerId,
        month,
        totalLimit: toAmount(values.totalLimit),
      });
    } catch (error) {
      if (isUniqueViolation(error, BUDGET_MONTH_UNIQUE_INDEX)) {
        throw new BudgetAlreadyExistsError();
      }

      throw error;
    }

    return this.writeCategoryLimits(ownerId, month, values.categoryLimits);
  }

  async replace(
    ownerId: number,
    month: string,
    values: BudgetValues,
  ): Promise<StoredBudget> {
    await this.repository.update(
      { userId: ownerId, month },
      { totalLimit: toAmount(values.totalLimit), updatedAt: new Date() },
    );

    return this.writeCategoryLimits(ownerId, month, values.categoryLimits);
  }

  async delete(ownerId: number, month: string): Promise<boolean> {
    const result = await this.repository.delete({ userId: ownerId, month });

    return (result.affected ?? 0) > 0;
  }

  private async writeCategoryLimits(
    ownerId: number,
    month: string,
    categoryLimits: BudgetCategoryLimit[],
  ): Promise<StoredBudget> {
    const budget = await this.repository.findOneOrFail({
      where: { userId: ownerId, month },
    });

    const limits = this.repository.manager.getRepository(
      BudgetCategoryLimitOrmEntity,
    );

    await limits.delete({ budgetId: budget.id });

    if (categoryLimits.length > 0) {
      await limits.insert(
        categoryLimits.map(({ category, limit }) => ({
          budgetId: budget.id,
          categoryId: category.id,
          amount: formatMoney(limit),
        })),
      );
    }

    const saved = await this.findByMonth(ownerId, month);

    if (!saved) {
      throw new Error('Saved budget must be readable');
    }

    return saved;
  }
}
