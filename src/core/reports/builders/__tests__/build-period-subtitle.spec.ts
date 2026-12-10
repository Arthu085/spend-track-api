import { createReportTranslate } from '@test/support/builders/report.builder';
import { buildPeriodSubtitle } from '../build-period-subtitle';

describe('buildPeriodSubtitle', () => {
  const period = { from: '2026-11-01', to: '2026-11-30' };

  it('describes the period in Portuguese', () => {
    expect(
      buildPeriodSubtitle(
        { label: 'Período de criação', ...period },
        createReportTranslate('pt-BR'),
      ),
    ).toBe('Período de criação: 01/11/2026 a 30/11/2026');
  });

  it('describes the period in English', () => {
    expect(
      buildPeriodSubtitle(
        { label: 'Creation period', ...period },
        createReportTranslate('en'),
      ),
    ).toBe('Creation period: 11/1/26 to 11/30/26');
  });
});
