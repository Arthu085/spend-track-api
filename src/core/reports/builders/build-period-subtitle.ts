import type { ReportPeriod, ReportTranslate } from '@shared/application/ports';
import { formatReportDate } from '../text/format-report-date';

export function buildPeriodSubtitle(
  period: ReportPeriod,
  translate: ReportTranslate,
): string {
  return translate('reports.period', {
    args: {
      label: period.label,
      from: formatReportDate(period.from, translate),
      to: formatReportDate(period.to, translate),
    },
  });
}
