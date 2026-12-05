import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListRecurrencesQueryDto } from '../list-recurrences-query.dto';

describe('ListRecurrencesQueryDto sorting', () => {
  it.each([
    {},
    { sortBy: 'description' },
    { sortBy: 'type', sortOrder: 'ASC' },
    { sortBy: 'amount', sortOrder: 'DESC' },
    { sortBy: 'state', sortOrder: 'ASC' },
  ])('accepts optional sorting %j', async (query) => {
    expect(
      await validate(plainToInstance(ListRecurrencesQueryDto, query)),
    ).toHaveLength(0);
  });

  it.each([
    { sortBy: 'nextOccurrenceDate' },
    { sortBy: 'id; DROP TABLE users' },
    { sortBy: ['description', 'type'] },
    { sortBy: '' },
    { sortOrder: 'asc' },
    { sortOrder: ['ASC', 'DESC'] },
  ])('rejects invalid sorting %j', async (query) => {
    const errors = await validate(
      plainToInstance(ListRecurrencesQueryDto, query),
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIn');
  });
});
