import { ReportEmptyError, ReportTooLargeError } from '@shared/domain/errors';

export const REPORT_MAX_ROWS = 2_000;

export const REPORT_QUERY_LIMIT = REPORT_MAX_ROWS + 1;

export function assertReportRowCount(count: number): void {
  if (count === 0) {
    throw new ReportEmptyError();
  }

  if (count > REPORT_MAX_ROWS) {
    throw new ReportTooLargeError(REPORT_MAX_ROWS);
  }
}
