import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListTransactionCategoriesQueryDto } from '../list-transaction-categories-query.dto';

describe('ListTransactionCategoriesQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'name' },
    { sortBy: 'scope', sortOrder: 'ASC' },
    { sortBy: 'status', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListTransactionCategoriesQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'kind' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['name', 'scope'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListTransactionCategoriesQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
