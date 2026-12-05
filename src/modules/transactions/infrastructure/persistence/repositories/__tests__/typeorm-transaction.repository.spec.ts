import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { TransactionOrmEntity } from '../../entities/transaction.orm-entity';
import { TypeOrmTransactionRepository } from '../typeorm-transaction.repository';

function build() {
  const { qb, orderBy, addOrderBy } = mockQueryBuilder<TransactionOrmEntity>();

  const adapter = new TypeOrmTransactionRepository(
    mockOf<Repository<TransactionOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmTransactionRepository list sorting', () => {
  it.each([
    ['date', 'transaction.date', 'ASC'],
    ['description', 'transaction.description', 'DESC'],
    ['type', 'transaction.type', 'ASC'],
    ['category', 'category.name', 'DESC'],
    ['account', 'account.name', 'ASC'],
    ['state', 'transaction.state', 'DESC'],
    ['amount', 'transaction.amount', 'ASC'],
  ] as const)(
    'sorts by %s with the newest row breaking ties',
    async (sortBy, column, sortOrder) => {
      const { adapter, orderBy, addOrderBy } = build();

      await adapter.findAllPaginatedByOwner(
        1,
        0,
        20,
        {},
        { sortBy, sortOrder },
      );

      expect(orderBy).toHaveBeenLastCalledWith(column, sortOrder);
      expect(addOrderBy).toHaveBeenLastCalledWith('transaction.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortBy: 'date' });

    expect(orderBy).toHaveBeenLastCalledWith('transaction.date', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('transaction.date', 'DESC');
  });
});
