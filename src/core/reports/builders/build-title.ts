import type { Content } from 'pdfmake/interfaces';
import { type ReportPageSize, REPORT_STYLE } from '../report-style';

export function buildTitle(
  title: string,
  subtitle: string | undefined,
  { width }: ReportPageSize,
): Content {
  const { title: style, mutedColor } = REPORT_STYLE;

  const lines: Content[] = [
    { text: title, fontSize: style.fontSize, bold: true },
  ];

  if (subtitle !== undefined) {
    lines.push({
      text: subtitle,
      fontSize: style.subtitleFontSize,
      color: mutedColor,
      margin: [0, style.subtitleSpacing, 0, 0],
    });
  }

  return {
    absolutePosition: { x: style.sideWidth, y: style.y },
    columns: [
      {
        width: width - 2 * style.sideWidth,
        alignment: 'center',
        stack: lines,
      },
    ],
  };
}
