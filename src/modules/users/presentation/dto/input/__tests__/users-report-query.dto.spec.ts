import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UsersReportQueryDto } from '../users-report-query.dto';

const toDto = (query: Record<string, unknown>) =>
  plainToInstance(UsersReportQueryDto, { timeZone: 'UTC', ...query });

async function invalidFields(query: Record<string, unknown>) {
  const errors = await validate(toDto(query));

  return errors.map(({ property }) => property);
}

describe('UsersReportQueryDto', () => {
  const uuid = randomUUID();

  it.each([
    {},
    { createdFrom: '2026-11-01', createdTo: '2026-11-30' },
    { createdFrom: '2026-11-01', createdTo: '2026-11-01' },
    { userUuids: uuid },
    { userUuids: Array.from({ length: 100 }, () => randomUUID()) },
    { includeInactive: 'true' },
  ])('accepts %p', async (query) => {
    await expect(invalidFields(query)).resolves.toEqual([]);
  });

  it.each([
    [{ createdFrom: '2026-11-01' }, 'createdTo'],
    [{ createdTo: '2026-11-01' }, 'createdFrom'],
    [{ createdFrom: '2026-11-02', createdTo: '2026-11-01' }, 'createdTo'],
    [{ createdFrom: '2026-02-30', createdTo: '2026-11-01' }, 'createdFrom'],
    [{ createdFrom: '2026-11-01', createdTo: '01/12/2026' }, 'createdTo'],
    [{ userUuids: 'nope' }, 'userUuids'],
    [{ userUuids: [uuid, uuid] }, 'userUuids'],
    [
      { userUuids: Array.from({ length: 101 }, () => randomUUID()) },
      'userUuids',
    ],
    [{ includeInactive: 'yes' }, 'includeInactive'],
    [{ includeInactive: ['true', 'true'] }, 'includeInactive'],
    [{ timeZone: undefined }, 'timeZone'],
    [{ timeZone: '+03:00' }, 'timeZone'],
  ])('rejects %p because of %s', async (query, field) => {
    await expect(invalidFields(query)).resolves.toContain(field);
  });

  it('normalizes a single uuid to an array and booleans from text', () => {
    expect(toDto({ userUuids: uuid, includeInactive: 'false' })).toMatchObject({
      userUuids: [uuid],
      includeInactive: false,
    });
  });
});
