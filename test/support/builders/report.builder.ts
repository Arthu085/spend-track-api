import en from '../../../src/i18n/en/reports.json';
import ptBR from '../../../src/i18n/pt-BR/reports.json';
import type {
  Report,
  ReportIssue,
  ReportTranslate,
} from '@shared/application/ports';
import type { OwnedReportRequest } from '@shared/application/reports';

const REPORT_TEXTS = { en, 'pt-BR': ptBR };

export function createReportTranslate(
  language: keyof typeof REPORT_TEXTS = 'pt-BR',
): ReportTranslate {
  const texts = new Map(Object.entries(REPORT_TEXTS[language]));

  return (key, options) =>
    (texts.get(key.replace('reports.', '')) ?? key).replace(
      /\{(\w+)\}/g,
      (_, name: string) => String(options?.args?.[name]),
    );
}

export function buildReportIssue(
  overrides: Partial<ReportIssue> = {},
): ReportIssue {
  return {
    issuedBy: 'Jane Doe',
    issuedAt: new Date('2026-12-10T14:09:00Z'),
    timeZone: 'America/Sao_Paulo',
    translate: createReportTranslate(),
    ...overrides,
  };
}

export function buildReportInput(overrides: Partial<Report> = {}): Report {
  return {
    title: 'Relatório de exemplo',
    columns: [
      { heading: 'Nome', width: '*' },
      { heading: 'Criado em', width: 88 },
    ],
    rows: [['Ana', new Date('2026-11-01T12:00:00Z')]],
    issue: buildReportIssue(),
    ...overrides,
  };
}

export function buildOwnedReportRequest(): OwnedReportRequest {
  return {
    ownerId: 7,
    issuedBy: 'Jane Doe',
    timeZone: 'America/Sao_Paulo',
    orientation: 'PORTRAIT',
    translate: (key) => `t:${key}`,
  };
}

export function mockReportGenerator() {
  return jest
    .fn<Promise<Buffer>, [Report]>()
    .mockResolvedValue(Buffer.from('%PDF-'));
}
