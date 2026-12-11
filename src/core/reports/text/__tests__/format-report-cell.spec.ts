import { createReportTranslate } from '@test/support/builders/report.builder';
import { createReportCellFormatter } from '../format-report-cell';

describe('createReportCellFormatter', () => {
  it.each([
    ['pt-BR' as const, '-1.234.567,80', '01/11/2026', /^01\/11\/2026, 09:00$/],
    ['en' as const, '-1,234,567.80', '11/1/26', /^11\/1\/26, 9:00\sAM$/],
  ])('follows the %s locale', (language, money, date, dateTime) => {
    const format = createReportCellFormatter({
      timeZone: 'America/Sao_Paulo',
      translate: createReportTranslate(language),
    });

    expect(format({ cents: -123456780 })).toBe(money);
    expect(format({ calendarDate: '2026-11-01' })).toBe(date);
    expect(format(new Date('2026-11-01T12:00:00Z'))).toMatch(dateTime);
  });

  it('keeps text, prints zero amounts, and marks missing values', () => {
    const format = createReportCellFormatter({
      timeZone: 'UTC',
      translate: createReportTranslate(),
    });

    expect(format('Ana')).toBe('Ana');
    expect(format({ cents: 0 })).toBe('0,00');
    expect(format(null)).toBe('-');
  });
});
