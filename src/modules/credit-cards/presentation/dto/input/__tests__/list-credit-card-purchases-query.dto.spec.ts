import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListCreditCardPurchasesQueryDto } from '../list-credit-card-purchases-query.dto';

describe('ListCreditCardPurchasesQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'purchaseDate' },
    { sortBy: 'description', sortOrder: 'ASC' },
    { sortBy: 'card', sortOrder: 'DESC' },
    { sortBy: 'category', sortOrder: 'ASC' },
    { sortBy: 'amount', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListCreditCardPurchasesQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'installments' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['purchaseDate', 'description'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListCreditCardPurchasesQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
