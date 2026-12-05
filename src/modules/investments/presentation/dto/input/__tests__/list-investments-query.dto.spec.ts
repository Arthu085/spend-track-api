import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListInvestmentsQueryDto } from '../list-investments-query.dto';

describe('ListInvestmentsQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'name' },
    { sortBy: 'type', sortOrder: 'ASC' },
    { sortBy: 'status', sortOrder: 'DESC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListInvestmentsQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'currentValue' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['name', 'type'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListInvestmentsQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
