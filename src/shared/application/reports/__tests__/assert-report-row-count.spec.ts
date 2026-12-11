import { ReportEmptyError, ReportTooLargeError } from '@shared/domain/errors';
import { assertReportRowCount } from '../assert-report-row-count';

describe('assertReportRowCount', () => {
  it.each([1, 2000])('accepts %i rows', (count) => {
    expect(() => assertReportRowCount(count)).not.toThrow();
  });

  it('rejects an empty report', () => {
    expect(() => assertReportRowCount(0)).toThrow(ReportEmptyError);
  });

  it('rejects more rows than the limit', () => {
    expect(() => assertReportRowCount(2001)).toThrow(
      new ReportTooLargeError(2000),
    );
  });
});
