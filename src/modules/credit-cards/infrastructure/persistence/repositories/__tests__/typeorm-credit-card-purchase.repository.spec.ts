import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { CreditCardPurchaseOrmEntity } from '../../entities/credit-card-purchase.orm-entity';
import { TypeOrmCreditCardPurchaseRepository } from '../typeorm-credit-card-purchase.repository';

function build() {
  const { qb, orderBy, addOrderBy } =
    mockQueryBuilder<CreditCardPurchaseOrmEntity>();

  const adapter = new TypeOrmCreditCardPurchaseRepository(
    mockOf<Repository<CreditCardPurchaseOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmCreditCardPurchaseRepository list sorting', () => {
  it.each([
    ['purchaseDate', 'purchase.purchaseDate', 'ASC'],
    ['description', 'purchase.description', 'DESC'],
    ['card', 'card.name', 'ASC'],
    ['category', 'category.name', 'DESC'],
    ['amount', 'purchase.amount', 'ASC'],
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
      expect(addOrderBy).toHaveBeenLastCalledWith('purchase.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(
      1,
      0,
      20,
      {},
      { sortBy: 'purchaseDate' },
    );

    expect(orderBy).toHaveBeenLastCalledWith('purchase.purchaseDate', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(1, 0, 20, {}, { sortOrder: 'DESC' });

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('purchase.purchaseDate', 'DESC');
  });
});
