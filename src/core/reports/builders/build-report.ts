import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import {
  DEFAULT_REPORT_ORIENTATION,
  type Report,
} from '@shared/application/ports';
import type { ReportContext } from '../report-context.type';
import { REPORT_PAGE_SIZES, REPORT_STYLE } from '../report-style';
import { buildFooter } from './build-footer';
import { buildFrame } from './build-frame';
import { buildHeader } from './build-header';
import { buildIssueBox } from './build-issue-box';
import { buildPeriodSubtitle } from './build-period-subtitle';
import { buildTable } from './build-table';
import { buildTitle } from './build-title';

export function buildReport(
  report: Report,
  context: ReportContext,
  content: Content = buildTable(report, context),
): TDocumentDefinitions {
  const {
    title,
    rows,
    issue,
    orientation = DEFAULT_REPORT_ORIENTATION,
  } = report;

  const { pageMargins: margins } = REPORT_STYLE;
  const pageSize = REPORT_PAGE_SIZES[orientation];
  const subtitle = resolveSubtitle(report);

  return {
    pageSize,
    pageMargins: [margins.left, margins.top, margins.right, margins.bottom],
    defaultStyle: { font: REPORT_STYLE.font },
    info: { title, creator: context.appName },
    language: issue.translate('reports.locale'),
    // Drawn after the content, so cell fills do not cover the frame's edges.
    header: () => [
      buildHeader(
        context.appName,
        buildTitle(title, subtitle, pageSize),
        buildIssueBox(issue, context, pageSize),
      ),
      buildFrame(pageSize),
    ],
    footer: (page, pages) =>
      buildFooter(rows.length, page, pages, issue.translate),
    content,
  };
}

function resolveSubtitle({ subtitle, issue }: Report): string | undefined {
  return typeof subtitle === 'object'
    ? buildPeriodSubtitle(subtitle, issue.translate)
    : subtitle;
}
