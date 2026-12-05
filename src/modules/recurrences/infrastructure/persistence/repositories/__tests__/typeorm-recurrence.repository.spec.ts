import type { Repository } from 'typeorm';
import { mockOf } from '@test/support/mocks/mock-of';
import { mockQueryBuilder } from '@test/support/mocks/query-builder.mock';
import type { RecurrenceOrmEntity } from '../../entities/recurrence.orm-entity';
import { TypeOrmRecurrenceRepository } from '../typeorm-recurrence.repository';

function build() {
  const { qb, orderBy, addOrderBy } = mockQueryBuilder<RecurrenceOrmEntity>();

  const adapter = new TypeOrmRecurrenceRepository(
    mockOf<Repository<RecurrenceOrmEntity>>({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    }),
  );

  return { adapter, orderBy, addOrderBy };
}

describe('TypeOrmRecurrenceRepository list sorting', () => {
  it.each([
    ['description', 'recurrence.description', 'ASC'],
    ['type', 'recurrence.type', 'DESC'],
    ['amount', 'recurrence.amount', 'ASC'],
    ['state', 'recurrence.state', 'DESC'],
  ] as const)(
    'sorts by %s with the newest row breaking ties',
    async (sortBy, column, sortOrder) => {
      const { adapter, orderBy, addOrderBy } = build();

      await adapter.findAllPaginatedByOwner(
        1,
        0,
        20,
        '2026-11-05',
        {},
        { sortBy, sortOrder },
      );

      expect(orderBy).toHaveBeenLastCalledWith(column, sortOrder);
      expect(addOrderBy).toHaveBeenLastCalledWith('recurrence.id', 'DESC');
    },
  );

  it('defaults an explicit sort field to ascending', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(
      1,
      0,
      20,
      '2026-11-05',
      {},
      { sortBy: 'description' },
    );

    expect(orderBy).toHaveBeenLastCalledWith('recurrence.description', 'ASC');
  });

  it('keeps the default order without a sort field', async () => {
    const { adapter, orderBy } = build();

    await adapter.findAllPaginatedByOwner(
      1,
      0,
      20,
      '2026-11-05',
      {},
      { sortOrder: 'DESC' },
    );

    expect(orderBy).toHaveBeenCalledTimes(1);
    expect(orderBy).toHaveBeenCalledWith('recurrence.description', 'ASC');
  });
});
