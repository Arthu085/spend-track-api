import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListCreditCardsQueryDto } from '../list-credit-cards-query.dto';

describe('ListCreditCardsQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'name' },
    { sortBy: 'creditLimit', sortOrder: 'ASC' },
    { sortBy: 'status', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListCreditCardsQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'outstanding' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['name', 'creditLimit'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListCreditCardsQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
