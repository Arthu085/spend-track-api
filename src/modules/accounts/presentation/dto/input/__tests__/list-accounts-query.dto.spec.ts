import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListAccountsQueryDto } from '../list-accounts-query.dto';

describe('ListAccountsQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'name' },
    { sortBy: 'type', sortOrder: 'ASC' },
    { sortBy: 'openingBalance', sortOrder: 'DESC' },
    { sortBy: 'status', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListAccountsQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'currentBalance' },
    { sortBy: 'name; DROP TABLE accounts' },
    { sortBy: ['name', 'status'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(plainToInstance(ListAccountsQueryDto, query));

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
