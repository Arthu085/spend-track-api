import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { CreditCardOrmEntity } from '../../entities/credit-card.orm-entity';
import { TypeOrmCreditCardRepository } from '../typeorm-credit-card.repository';

function build() {
  const { qb, orderBy, addOrderBy } = mockQueryBuilder<CreditCardOrmEntity>();

  const adapter = new TypeOrmCreditCardRepository(
    mockOf<Repository<CreditCardOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmCreditCardRepository list sorting', () => {
  it.each([
    ['name', 'card.name', 'ASC'],
    ['creditLimit', 'card.creditLimit', 'DESC'],
    ['status', 'card.status', 'ASC'],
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
      expect(addOrderBy).toHaveBeenLastCalledWith('card.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortBy: 'name' });

    expect(orderBy).toHaveBeenLastCalledWith('card.name', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('card.isDefault', 'DESC');
  });
});
