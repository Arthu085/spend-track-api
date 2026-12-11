import type { Content, TableCell } from 'pdfmake/interfaces';
import type { ReportIssue } from '@shared/application/ports';
import type { ReportContext } from '../report-context.type';
import { type ReportPageSize, REPORT_STYLE } from '../report-style';
import { createReportDateTimeFormatter } from '../text/format-report-date';
import { truncateToWidth } from '../text/truncate-to-width';

export function buildIssueBox(
  { issuedBy, issuedAt, timeZone, translate }: ReportIssue,
  { measureText }: ReportContext,
  { width }: ReportPageSize,
): Content {
  const { issueBox: style } = REPORT_STYLE;
  const formatDateTime = createReportDateTimeFormatter(timeZone, translate);

  const buildRow = (label: string, value: string): TableCell[] => {
    const labelText = `${label} `;
    const labelWidth = measureText(labelText, style.fontSize, 'bold');

    const valueText = truncateToWidth(
      value,
      style.contentWidth - labelWidth,
      (text) => measureText(text, style.fontSize),
    );

    return [
      { text: [{ text: labelText, bold: true }, valueText], noWrap: true },
    ];
  };

  return {
    absolutePosition: {
      x: width - style.frameInnerEdge - style.width,
      y: style.frameInnerEdge,
    },
    fontSize: style.fontSize,
    table: {
      widths: [style.contentWidth],
      body: [
        buildRow(translate('reports.issued_at'), formatDateTime(issuedAt)),
        buildRow(translate('reports.issued_by'), issuedBy),
      ],
    },
    // The page frame already draws the top and right edges.
    layout: {
      hLineWidth: (line) => (line === 0 ? 0 : style.lineWidth),
      vLineWidth: (line) => (line === 0 ? style.lineWidth : 0),
      hLineColor: () => style.lineColor,
      vLineColor: () => style.lineColor,
      fillColor: () => style.fillColor,
      paddingLeft: () => style.paddingStart,
      paddingRight: () => style.paddingEnd,
      paddingTop: () => style.paddingVertical,
      paddingBottom: () => style.paddingVertical,
    },
  };
}
