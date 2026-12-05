import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { TransactionCategoryOrmEntity } from '../../entities/transaction-category.orm-entity';
import { TypeOrmTransactionCategoryRepository } from '../typeorm-transaction-category.repository';

function build() {
  const { qb, orderBy, addOrderBy } =
    mockQueryBuilder<TransactionCategoryOrmEntity>();

  const adapter = new TypeOrmTransactionCategoryRepository(
    mockOf<Repository<TransactionCategoryOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmTransactionCategoryRepository list sorting', () => {
  it.each([
    ['name', 'category.name', 'ASC', 'NULLS FIRST'],
    ['scope', 'category.userId', 'DESC', 'NULLS LAST'],
    ['status', 'category.status', 'ASC', 'NULLS FIRST'],
  ] as const)(
    'sorts by %s with the newest row breaking ties',
    async (sortBy, column, sortOrder, nulls) => {
      const { adapter, orderBy, addOrderBy } = build();

      await adapter.findAllPaginatedVisibleTo(
        1,
        0,
        20,
        {},
        { sortBy, sortOrder },
      );

      expect(orderBy).toHaveBeenLastCalledWith(column, sortOrder, nulls);
      expect(addOrderBy).toHaveBeenLastCalledWith('category.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedVisibleTo(1, 0, 20, {}, { sortBy: 'name' });

    expect(orderBy).toHaveBeenLastCalledWith(
      'category.name',
      'ASC',
      'NULLS FIRST',
    );
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedVisibleTo(
      1,
      0,
      20,
      {},
      { sortOrder: 'DESC' },
    );

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('category.kind', 'ASC');
  });
});
