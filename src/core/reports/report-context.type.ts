import type { MeasureText } from './text/create-text-measurer';

export interface ReportContext {
  appName: string;
  measureText: MeasureText;
}
