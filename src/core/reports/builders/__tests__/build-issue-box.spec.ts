import {
  buildReportIssue,
  createReportTranslate,
} from '@test/support/builders/report.builder';
import { REPORT_PAGE_SIZES, REPORT_STYLE } from '../../report-style';
import { createTextMeasurer } from '../../text/create-text-measurer';
import { buildIssueBox } from '../build-issue-box';

describe('buildIssueBox', () => {
  const context = { appName: 'App', measureText: createTextMeasurer() };

  const build = (
    issue: Parameters<typeof buildReportIssue>[0] = {},
    pageSize = REPORT_PAGE_SIZES.LANDSCAPE,
  ) => buildIssueBox(buildReportIssue(issue), context, pageSize);

  const line = (label: string, value: unknown) => [
    { text: [{ text: `${label} `, bold: true }, value], noWrap: true },
  ];

  it('prints each value right after its label, with the date in the given time zone', () => {
    expect(build()).toMatchObject({
      table: {
        body: [
          line('Emitido em:', '10/12/2026, 11:09'),
          line('Emitido por:', 'Jane Doe'),
        ],
      },
    });
  });

  it('follows the report language', () => {
    expect(
      build({ timeZone: 'UTC', translate: createReportTranslate('en') }),
    ).toMatchObject({
      table: {
        body: [
          line('Issued at:', expect.stringMatching(/^12\/10\/26, 2:09\sPM$/)),
          line('Issued by:', 'Jane Doe'),
        ],
      },
    });
  });

  it('cuts a long issuer name to the width its label leaves', () => {
    const issuedBy = 'Maria Aparecida da Conceição dos Santos';
    const issuer = 'Maria Aparecida da Co...';
    const { contentWidth, fontSize } = REPORT_STYLE.issueBox;

    expect(build({ issuedBy })).toMatchObject({
      table: { body: [expect.anything(), line('Emitido por:', issuer)] },
    });
    expect(
      context.measureText('Emitido por: ', fontSize, 'bold') +
        context.measureText(issuer, fontSize),
    ).toBeLessThanOrEqual(contentWidth);
  });

  it.each([
    ['LANDSCAPE' as const, 841.89],
    ['PORTRAIT' as const, 595.28],
  ])(
    'touches the right edge of the frame on a %s page',
    (orientation, width) => {
      expect(build({}, REPORT_PAGE_SIZES[orientation])).toMatchObject({
        absolutePosition: {
          x: expect.closeTo(width - 20.5 - 148) as number,
          y: 20.5,
        },
      });
    },
  );
});
