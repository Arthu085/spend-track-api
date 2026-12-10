import { buildReportInput } from '@test/support/builders/report.builder';
import { createTextMeasurer } from '../../text/create-text-measurer';
import { buildReport } from '../build-report';

describe('buildReport', () => {
  const context = { appName: 'App', measureText: createTextMeasurer() };

  function renderHeader(report: ReturnType<typeof buildReport>): string {
    const { header } = report;

    if (typeof header !== 'function') {
      throw new Error('Expected a dynamic header');
    }

    return JSON.stringify(
      header(1, 1, { orientation: 'landscape', width: 0, height: 0 }),
    );
  }

  it('describes the period in the subtitle', () => {
    const report = buildReport(
      buildReportInput({
        subtitle: {
          label: 'Período de criação',
          from: '2026-11-01',
          to: '2026-11-30',
        },
      }),
      context,
    );

    expect(renderHeader(report)).toContain(
      'Período de criação: 01/11/2026 a 30/11/2026',
    );
  });

  it('prints a text subtitle as given', () => {
    const report = buildReport(buildReportInput({ subtitle: 'Any' }), context);

    expect(renderHeader(report)).toContain('"text":"Any"');
  });

  it.each([
    [undefined, { width: 841.89, height: 595.28 }],
    ['LANDSCAPE' as const, { width: 841.89, height: 595.28 }],
    ['PORTRAIT' as const, { width: 595.28, height: 841.89 }],
  ])('sizes the page for the orientation %s', (orientation, pageSize) => {
    expect(
      buildReport(buildReportInput({ orientation }), context).pageSize,
    ).toEqual(pageSize);
  });

  it('uses the table as content by default', () => {
    expect(buildReport(buildReportInput(), context).content).toHaveProperty(
      'table',
    );
  });

  it('keeps the frame, header, and footer when the content is replaced', () => {
    const content = { text: 'Something else' };

    const report = buildReport(buildReportInput(), context, content);

    expect(report).toMatchObject({
      content,
      footer: expect.any(Function) as unknown,
    });
    expect(renderHeader(report)).toContain('"type":"rect"');
    expect(renderHeader(report)).toContain('Relatório de exemplo');
  });
});
