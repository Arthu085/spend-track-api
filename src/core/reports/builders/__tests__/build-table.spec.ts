import type { ContentTable, CustomTableLayout } from 'pdfmake/interfaces';
import { buildReportInput } from '@test/support/builders/report.builder';
import { createTextMeasurer } from '../../text/create-text-measurer';
import { buildTable } from '../build-table';

describe('buildTable', () => {
  const context = { appName: 'App', measureText: createTextMeasurer() };

  it('repeats the headings on every page and never splits a row', () => {
    expect(buildTable(buildReportInput(), context)).toMatchObject({
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: ['*', 88],
        body: [
          [
            { text: 'Nome', bold: true, fillColor: '#e8e8e8' },
            { text: 'Criado em', bold: true, fillColor: '#e8e8e8' },
          ],
          [{ text: 'Ana' }, { text: '01/11/2026, 09:00' }],
        ],
      },
    });
  });

  it.each([
    ['LANDSCAPE' as const, ['*', 88]],
    ['PORTRAIT' as const, ['*', 74]],
  ])('uses the column widths of a %s page', (orientation, widths) => {
    const columns = [
      { heading: 'Nome', width: '*' as const },
      { heading: 'Criado em', width: { LANDSCAPE: 88, PORTRAIT: 74 } },
    ];

    expect(
      buildTable(buildReportInput({ columns, orientation }), context),
    ).toMatchObject({ table: { widths } });
  });

  it('aligns the heading and the cells of a column', () => {
    const report = buildReportInput({
      columns: [
        { heading: 'Nome', width: '*' },
        { heading: 'Valor', width: 56, alignment: 'right' },
      ],
      rows: [['Ana', { cents: 1050 }]],
    });

    expect(buildTable(report, context)).toMatchObject({
      table: {
        body: [
          [{ text: 'Nome' }, { text: 'Valor', alignment: 'right' }],
          [{ text: 'Ana' }, { text: '10,50', alignment: 'right' }],
        ],
      },
    });
  });

  it('reaches the frame, which draws its left and right edges', () => {
    const { margin, layout } = buildTable(
      buildReportInput(),
      context,
    ) as ContentTable;

    const { vLineWidth } = layout as CustomTableLayout;

    expect(margin).toEqual([-13.5, 0, -13.5, 0]);
    expect(
      [0, 1, 2].map((line) => vLineWidth?.(line, {} as ContentTable)),
    ).toEqual([0, 0.5, 0]);
  });

  it('lets a word wider than its column break anywhere', () => {
    const email = `${'a'.repeat(243)}@example.com`;
    const rows = [[`Ana ${email}`, '']];

    expect(buildTable(buildReportInput({ rows }), context)).toMatchObject({
      table: {
        body: [
          expect.anything(),
          [
            { text: ['Ana', ' ', { text: email, wordBreak: 'break-all' }] },
            { text: '' },
          ],
        ],
      },
    });
  });
});
