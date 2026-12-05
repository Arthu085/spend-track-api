import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListInvestmentMovementsQueryDto } from '../list-investment-movements-query.dto';

describe('ListInvestmentMovementsQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'date' },
    { sortBy: 'type', sortOrder: 'ASC' },
    { sortBy: 'amount', sortOrder: 'DESC' },
    { sortBy: 'state', sortOrder: 'ASC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListInvestmentMovementsQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'account' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['date', 'type'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListInvestmentMovementsQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
