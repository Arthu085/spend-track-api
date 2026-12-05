import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  BaseTransactionalRepository,
  applyExactFilter,
  applyILikeFilter,
} from '@shared/infrastructure/persistence';
import type { AccountListSort } from '../../../domain/repositories/account-list-sort';
import { AccountEntity } from '../../../domain/entities/account.entity';
import type {
  AccountListFilters,
  AccountRepository,
  PaginatedAccounts,
} from '../../../domain/repositories/account.repository';
import { AccountOrmEntity } from '../entities/account.orm-entity';
import { AccountMapper } from '../mappers/account.mapper';

const OWNER_ACCOUNTS_LOCK_NAMESPACE = 672502;

const ACCOUNT_SORT_COLUMNS = {
  name: 'account.name',
  type: 'account.type',
  openingBalance: 'account.openingBalance',
  status: 'account.status',
};

@Injectable()
export class TypeOrmAccountRepository
  extends BaseTransactionalRepository<AccountOrmEntity>
  implements AccountRepository
{
  constructor(
    @InjectRepository(AccountOrmEntity)
    repository: Repository<AccountOrmEntity>,
  ) {
    super(repository);
  }

  async findAllByOwner(
    ownerId: number,
    filters: AccountListFilters = {},
  ): Promise<AccountEntity[]> {
    const rows = await this.ownerListQuery(ownerId, filters).getMany();

    return rows.map((row) => AccountMapper.toDomain(row));
  }

  async findAllPaginatedByOwner(
    ownerId: number,
    offset: number,
    limit: number,
    filters: AccountListFilters = {},
    sort?: AccountListSort,
  ): Promise<PaginatedAccounts> {
    const qb = this.ownerListQuery(ownerId, filters).skip(offset).take(limit);

    if (sort?.sortBy) {
      qb.orderBy(
        ACCOUNT_SORT_COLUMNS[sort.sortBy],
        sort.sortOrder ?? 'ASC',
      ).addOrderBy('account.id', 'DESC');
    }

    const [rows, total] = await qb.getManyAndCount();

    return { items: rows.map((row) => AccountMapper.toDomain(row)), total };
  }

  private ownerListQuery(ownerId: number, filters: AccountListFilters) {
    const qb = this.repository
      .createQueryBuilder('account')
      .where('account.userId = :ownerId', { ownerId })
      .orderBy('account.isDefault', 'DESC')
      .addOrderBy('account.name', 'ASC')
      .addOrderBy('account.id', 'ASC');

    applyILikeFilter(qb, 'account.name', 'name', filters.name);
    applyExactFilter(qb, 'account.type', 'type', filters.type);
    applyExactFilter(qb, 'account.status', 'status', filters.status);

    return qb;
  }

  async findByUuidForOwner(
    uuid: string,
    ownerId: number,
  ): Promise<AccountEntity | null> {
    const row = await this.repository.findOne({
      where: { uuid, userId: ownerId },
    });

    return row ? AccountMapper.toDomain(row) : null;
  }

  async lockOwnerAccounts(ownerId: number): Promise<void> {
    await this.repository.query('SELECT pg_advisory_xact_lock($1, $2)', [
      OWNER_ACCOUNTS_LOCK_NAMESPACE,
      ownerId,
    ]);
  }

  async clearDefault(ownerId: number): Promise<void> {
    await this.repository.update(
      { userId: ownerId, isDefault: true },
      { isDefault: false },
    );
  }

  async create(account: AccountEntity): Promise<AccountEntity> {
    return this.saveAndReload(account);
  }

  async update(account: AccountEntity): Promise<AccountEntity> {
    return this.saveAndReload(account);
  }

  async softDelete(account: AccountEntity): Promise<void> {
    await this.repository.update(
      { id: account.id },
      { isDefault: false, deletedAt: new Date() },
    );
  }

  private async saveAndReload(account: AccountEntity): Promise<AccountEntity> {
    const saved = await this.repository.save(AccountMapper.toOrm(account));

    return AccountMapper.toDomain(
      await this.repository.findOneOrFail({ where: { id: saved.id } }),
    );
  }
}
