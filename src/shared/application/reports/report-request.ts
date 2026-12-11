import type { ReportOrientation, ReportTranslate } from '../ports';

export interface ReportDateRange {
  from: string;
  to: string;
}

export interface OwnedReportRequest {
  ownerId: number;
  orientation?: ReportOrientation;
  timeZone: string;
  issuedBy: string;
  translate: ReportTranslate;
}
