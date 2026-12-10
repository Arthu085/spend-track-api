import { startOfDayInTimeZone } from '../start-of-day-in-time-zone';

describe('startOfDayInTimeZone', () => {
  it.each([
    ['UTC', '2026-11-01', '2026-11-01T00:00:00.000Z'],
    ['America/Sao_Paulo', '2026-11-01', '2026-11-01T03:00:00.000Z'],
    ['Pacific/Kiritimati', '2026-11-01', '2026-10-31T10:00:00.000Z'],
    ['Pacific/Pago_Pago', '2026-11-01', '2026-11-01T11:00:00.000Z'],
    ['Asia/Kathmandu', '2026-11-01', '2026-10-31T18:15:00.000Z'],
  ])('resolves midnight in %s on %s', (timeZone, date, expected) => {
    expect(startOfDayInTimeZone(date, timeZone).toISOString()).toBe(expected);
  });

  it('starts at 01:00 when the clock change skips midnight', () => {
    expect(
      startOfDayInTimeZone('2018-11-04', 'America/Sao_Paulo').toISOString(),
    ).toBe('2018-11-04T03:00:00.000Z');
  });

  it('starts at the first midnight when the clock change repeats it', () => {
    expect(
      startOfDayInTimeZone('2026-11-01', 'America/Havana').toISOString(),
    ).toBe('2026-11-01T04:00:00.000Z');
  });

  it('resolves a later day, including past the last four-digit year', () => {
    expect(startOfDayInTimeZone('2026-11-30', 'UTC', 1).toISOString()).toBe(
      '2026-12-01T00:00:00.000Z',
    );
    expect(startOfDayInTimeZone('9999-12-31', 'UTC', 1).toISOString()).toBe(
      '+010000-01-01T00:00:00.000Z',
    );
  });
});
