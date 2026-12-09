import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FINANCE_NAME_MAX_LENGTH } from '@shared/domain/constraints';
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

describe('ListTransactionCategoriesQueryDto name filter', () => {
  it('accepts a name up to the category name length', async () => {
    expect(
      await validate(
        plainToInstance(ListTransactionCategoriesQueryDto, {
          name: 'a'.repeat(FINANCE_NAME_MAX_LENGTH),
        }),
      ),
    ).toHaveLength(0);
  });

  it('rejects a name longer than a category name', async () => {
    const errors = await validate(
      plainToInstance(ListTransactionCategoriesQueryDto, {
        name: 'a'.repeat(FINANCE_NAME_MAX_LENGTH + 1),
      }),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });
});
