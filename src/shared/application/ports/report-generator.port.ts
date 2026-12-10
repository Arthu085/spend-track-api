export const REPORT_GENERATOR = Symbol('REPORT_GENERATOR');

export const REPORT_ORIENTATIONS = ['LANDSCAPE', 'PORTRAIT'] as const;

export type ReportOrientation = (typeof REPORT_ORIENTATIONS)[number];

export const DEFAULT_REPORT_ORIENTATION: ReportOrientation = 'LANDSCAPE';

export type ReportTranslate = (
  key: string,
  options?: { args?: Record<string, unknown> },
) => string;

export type ReportColumnWidth = number | '*';

export interface ReportColumn {
  heading: string;
  width: ReportColumnWidth | Record<ReportOrientation, ReportColumnWidth>;
  alignment?: 'left' | 'right';
}

export interface ReportCalendarDate {
  calendarDate: string;
}

export interface ReportMoney {
  cents: number;
}

export type ReportCell =
  | string
  | Date
  | ReportCalendarDate
  | ReportMoney
  | null;

export interface ReportPeriod {
  label: string;
  from: string;
  to: string;
}

export interface ReportIssue {
  issuedBy: string;
  issuedAt: Date;
  timeZone: string;
  translate: ReportTranslate;
}

export interface Report {
  title: string;
  subtitle?: string | ReportPeriod;
  orientation?: ReportOrientation;
  columns: ReportColumn[];
  rows: ReportCell[][];
  issue: ReportIssue;
}

export interface ReportGeneratorPort {
  generate(report: Report): Promise<Buffer>;
}
