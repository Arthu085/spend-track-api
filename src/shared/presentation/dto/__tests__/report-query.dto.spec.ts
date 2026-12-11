import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReportPeriodQueryDto } from '../report-query.dto';

async function invalidFields(query: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(ReportPeriodQueryDto, { timeZone: 'UTC', ...query }),
  );

  return errors.map(({ property }) => property);
}

describe('ReportPeriodQueryDto', () => {
  it.each([
    {},
    { from: '2026-11-01', to: '2026-11-01' },
    { from: '2026-11-01', to: '2026-11-30', orientation: 'PORTRAIT' },
  ])('accepts %p', async (query) => {
    await expect(invalidFields(query)).resolves.toEqual([]);
  });

  it.each([
    [{ from: '2026-11-01' }, 'to'],
    [{ to: '2026-11-01' }, 'from'],
    [{ from: '2026-11-02', to: '2026-11-01' }, 'to'],
    [{ from: '2026-02-30', to: '2026-11-01' }, 'from'],
    [{ timeZone: undefined }, 'timeZone'],
    [{ orientation: 'sideways' }, 'orientation'],
  ])('rejects %p because of %s', async (query, field) => {
    await expect(invalidFields(query)).resolves.toEqual([field]);
  });
});
