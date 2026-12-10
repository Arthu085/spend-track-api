import { dirname, join } from 'node:path';
import { REPORT_STYLE } from './report-style';

const ROBOTO_DIRECTORY = join(
  dirname(require.resolve('pdfmake/package.json')),
  'fonts',
  'Roboto',
);

export const REPORT_FONT_FILES = {
  normal: join(ROBOTO_DIRECTORY, 'Roboto-Regular.ttf'),
  bold: join(ROBOTO_DIRECTORY, 'Roboto-Medium.ttf'),
};

export const REPORT_FONTS = { [REPORT_STYLE.font]: REPORT_FONT_FILES };
