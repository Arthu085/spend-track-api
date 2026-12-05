import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { AccountOrmEntity } from '../../entities/account.orm-entity';
import { TypeOrmAccountRepository } from '../typeorm-account.repository';

function build() {
  const { qb, orderBy, addOrderBy } = mockQueryBuilder<AccountOrmEntity>();

  const adapter = new TypeOrmAccountRepository(
    mockOf<Repository<AccountOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmAccountRepository list sorting', () => {
  it.each([
    ['name', 'account.name', 'ASC'],
    ['type', 'account.type', 'DESC'],
    ['openingBalance', 'account.openingBalance', 'ASC'],
    ['status', 'account.status', 'DESC'],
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
      expect(addOrderBy).toHaveBeenLastCalledWith('account.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortBy: 'name' });

    expect(orderBy).toHaveBeenLastCalledWith('account.name', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('account.isDefault', 'DESC');
  });
});
