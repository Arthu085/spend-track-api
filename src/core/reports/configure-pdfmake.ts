import pdfmake from 'pdfmake';
import { REPORT_FONT_FILES, REPORT_FONTS } from './report-fonts';

const allowedFiles = new Set(Object.values(REPORT_FONT_FILES));

export function configurePdfmake(): void {
  pdfmake.setFonts(REPORT_FONTS);
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy((path) => allowedFiles.has(path));
}
