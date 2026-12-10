import type { Content } from 'pdfmake/interfaces';
import type { ReportTranslate } from '@shared/application/ports';
import { REPORT_STYLE } from '../report-style';

export function buildFooter(
  total: number,
  page: number,
  pages: number,
  translate: ReportTranslate,
): Content {
  const { footer, mutedColor, pageMargins } = REPORT_STYLE;
  const { left, right } = pageMargins;

  return {
    margin: [left, footer.marginTop, right, 0],
    fontSize: footer.fontSize,
    color: mutedColor,
    columns: [
      { text: translate('reports.total', { args: { total } }) },
      {
        text: translate('reports.page', { args: { page, pages } }),
        alignment: 'right',
      },
    ],
  };
}
