import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { InvestmentMovementOrmEntity } from '../../entities/investment-movement.orm-entity';
import { TypeOrmInvestmentMovementRepository } from '../typeorm-investment-movement.repository';

function build() {
  const { qb, orderBy, addOrderBy } =
    mockQueryBuilder<InvestmentMovementOrmEntity>();

  const adapter = new TypeOrmInvestmentMovementRepository(
    mockOf<Repository<InvestmentMovementOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmInvestmentMovementRepository list sorting', () => {
  it.each([
    ['date', 'movement.date', 'ASC'],
    ['type', 'movement.type', 'DESC'],
    ['amount', 'movement.amount', 'ASC'],
    ['state', 'movement.state', 'DESC'],
  ] as const)(
    'sorts by %s with the newest row breaking ties',
    async (sortBy, column, sortOrder) => {
      const { adapter, orderBy, addOrderBy } = build();

      await adapter.findPaginatedByInvestment(1, 2, 0, 20, {
        sortBy,
        sortOrder,
      });

      expect(orderBy).toHaveBeenLastCalledWith(column, sortOrder);
      expect(addOrderBy).toHaveBeenLastCalledWith('movement.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findPaginatedByInvestment(1, 2, 0, 20, { sortBy: 'date' });

    expect(orderBy).toHaveBeenLastCalledWith('movement.date', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findPaginatedByInvestment(1, 2, 0, 20, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('movement.date', 'DESC');
  });
});
