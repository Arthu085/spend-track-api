import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListTransactionsQueryDto } from '../list-transactions-query.dto';

describe('ListTransactionsQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'date' },
    { sortBy: 'description', sortOrder: 'ASC' },
    { sortBy: 'type', sortOrder: 'DESC' },
    { sortBy: 'category', sortOrder: 'ASC' },
    { sortBy: 'account', sortOrder: 'DESC' },
    { sortBy: 'state', sortOrder: 'ASC' },
    { sortBy: 'amount', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListTransactionsQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'notes' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['date', 'description'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListTransactionsQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
