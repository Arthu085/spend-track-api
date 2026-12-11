import type { Content } from 'pdfmake/interfaces';
import { type ReportPageSize, REPORT_STYLE } from '../report-style';

export function buildFrame({ width, height }: ReportPageSize): Content {
  const { frame } = REPORT_STYLE;

  return {
    absolutePosition: { x: 0, y: 0 },
    canvas: [
      {
        type: 'rect',
        x: frame.offset,
        y: frame.offset,
        w: width - 2 * frame.offset,
        h: height - 2 * frame.offset,
        lineWidth: frame.lineWidth,
        lineColor: frame.color,
      },
    ],
  };
}
