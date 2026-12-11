import { createReportTranslate } from '@test/support/builders/report.builder';
import { buildFooter } from '../build-footer';

describe('buildFooter', () => {
  it.each([
    ['pt-BR' as const, 'Total de registros: 60', 'Página 2 de 3'],
    ['en' as const, 'Total records: 60', 'Page 2 of 3'],
  ])('shows the total and the page number in %s', (language, total, page) => {
    expect(
      buildFooter(60, 2, 3, createReportTranslate(language)),
    ).toMatchObject({
      fontSize: 8.5,
      color: '#595959',
      columns: [{ text: total }, { text: page, alignment: 'right' }],
    });
  });
});
