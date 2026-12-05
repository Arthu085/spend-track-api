import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { InvestmentOrmEntity } from '../../entities/investment.orm-entity';
import { TypeOrmInvestmentRepository } from '../typeorm-investment.repository';

function build() {
  const { qb, orderBy, addOrderBy } = mockQueryBuilder<InvestmentOrmEntity>();

  const adapter = new TypeOrmInvestmentRepository(
    mockOf<Repository<InvestmentOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmInvestmentRepository list sorting', () => {
  it.each([
    ['name', 'investment.name', 'ASC'],
    ['type', 'investment.type', 'DESC'],
    ['status', 'investment.status', 'ASC'],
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
      expect(addOrderBy).toHaveBeenLastCalledWith('investment.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortBy: 'name' });

    expect(orderBy).toHaveBeenLastCalledWith('investment.name', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('investment.name', 'ASC');
  });
});
