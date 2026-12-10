import type { Content } from 'pdfmake/interfaces';
import {
  DEFAULT_REPORT_ORIENTATION,
  type Report,
  type ReportCell,
  type ReportColumnWidth,
} from '@shared/application/ports';
import type { ReportContext } from '../report-context.type';
import { REPORT_PAGE_SIZES, REPORT_STYLE } from '../report-style';
import { breakLongWords } from '../text/break-long-words';
import { createReportDateTimeFormatter } from '../text/format-report-date';

export function buildTable(
  {
    columns,
    rows,
    issue,
    orientation = DEFAULT_REPORT_ORIENTATION,
  }: Pick<Report, 'columns' | 'rows' | 'issue' | 'orientation'>,
  { measureText }: ReportContext,
): Content {
  const { pageMargins, table: style } = REPORT_STYLE;

  const columnWidths = columns.map(({ width }) =>
    typeof width === 'object' ? width[orientation] : width,
  );

  const textWidths = resolveTextWidths(
    columnWidths,
    REPORT_PAGE_SIZES[orientation].width - 2 * style.frameInnerEdge,
  );

  const formatDateTime = createReportDateTimeFormatter(
    issue.timeZone,
    issue.translate,
  );

  const buildCell = (cell: ReportCell, column: number) => ({
    text: breakLongWords(
      cell instanceof Date ? formatDateTime(cell) : cell,
      textWidths[column],
      (text) => measureText(text, style.fontSize),
    ),
  });

  return {
    margin: [
      style.frameInnerEdge - pageMargins.left,
      0,
      style.frameInnerEdge - pageMargins.right,
      0,
    ],
    fontSize: style.fontSize,
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: columnWidths,
      body: [
        columns.map(({ heading }) => ({
          text: heading,
          bold: true,
          fillColor: style.headingFillColor,
        })),
        ...rows.map((row) => row.map(buildCell)),
      ],
    },
    // The page frame already draws the left and right edges.
    layout: {
      hLineWidth: () => style.lineWidth,
      vLineWidth: (line) =>
        line === 0 || line === columns.length ? 0 : style.lineWidth,
      hLineColor: () => style.lineColor,
      vLineColor: () => style.lineColor,
      paddingLeft: () => style.paddingHorizontal,
      paddingRight: () => style.paddingHorizontal,
      paddingTop: () => style.paddingVertical,
      paddingBottom: () => style.paddingVertical,
    },
  };
}

function resolveTextWidths(
  columnWidths: ReportColumnWidth[],
  tableWidth: number,
): number[] {
  const { paddingHorizontal, lineWidth } = REPORT_STYLE.table;

  const gridWidth =
    columnWidths.length * 2 * paddingHorizontal +
    (columnWidths.length - 1) * lineWidth;

  const fixedWidths = columnWidths.filter((width) => width !== '*');

  const remainingWidth =
    tableWidth -
    gridWidth -
    fixedWidths.reduce((total, width) => total + width, 0);

  const flexibleWidth =
    remainingWidth / (columnWidths.length - fixedWidths.length);

  return columnWidths.map((width) => (width === '*' ? flexibleWidth : width));
}
