import type { Content } from 'pdfmake/interfaces';
import { REPORT_STYLE } from '../report-style';

export function buildHeader(
  appName: string,
  title: Content,
  issueBox: Content,
): Content {
  const { appName: style, mutedColor } = REPORT_STYLE;

  return [
    {
      absolutePosition: { x: style.x, y: style.y },
      columns: [
        {
          width: style.width,
          text: appName,
          fontSize: style.fontSize,
          color: mutedColor,
        },
      ],
    },
    title,
    issueBox,
  ];
}
