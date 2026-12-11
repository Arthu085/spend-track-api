import type { ReportCell, ReportIssue } from '@shared/application/ports';
import {
  createReportDateFormatter,
  createReportDateTimeFormatter,
} from './format-report-date';

const EMPTY_CELL = '-';

export function createReportCellFormatter({
  timeZone,
  translate,
}: Pick<ReportIssue, 'timeZone' | 'translate'>): (cell: ReportCell) => string {
  const formatDate = createReportDateFormatter(translate);
  const formatDateTime = createReportDateTimeFormatter(timeZone, translate);

  const moneyFormatter = new Intl.NumberFormat(translate('reports.locale'), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (cell) => {
    if (cell === null) {
      return EMPTY_CELL;
    }

    if (typeof cell === 'string') {
      return cell;
    }

    if (cell instanceof Date) {
      return formatDateTime(cell);
    }

    return 'cents' in cell
      ? moneyFormatter.format(cell.cents / 100)
      : formatDate(cell.calendarDate);
  };
}
