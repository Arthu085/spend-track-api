import type { ReportTranslate } from '@shared/application/ports';

const localeOf = (translate: ReportTranslate): string =>
  translate('reports.locale');

export function formatReportDate(
  date: string,
  translate: ReportTranslate,
): string {
  return createReportDateFormatter(translate)(date);
}

export function createReportDateFormatter(
  translate: ReportTranslate,
): (date: string) => string {
  const formatter = new Intl.DateTimeFormat(localeOf(translate), {
    dateStyle: 'short',
    timeZone: 'UTC',
  });

  return (date) => formatter.format(new Date(date));
}

export function createReportDateTimeFormatter(
  timeZone: string,
  translate: ReportTranslate,
): (date: Date) => string {
  const formatter = new Intl.DateTimeFormat(localeOf(translate), {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  });

  return (date) => formatter.format(date);
}
