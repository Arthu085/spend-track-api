import PDFDocument from 'pdfkit';
import { REPORT_FONT_FILES } from '../report-fonts';

export type MeasureText = (
  text: string,
  fontSize: number,
  font?: keyof typeof REPORT_FONT_FILES,
) => number;

export function createTextMeasurer(): MeasureText {
  const document = new PDFDocument({
    autoFirstPage: false,
    font: REPORT_FONT_FILES.normal,
  });

  return (text, fontSize, font = 'normal') =>
    document.font(REPORT_FONT_FILES[font], fontSize).widthOfString(text);
}
