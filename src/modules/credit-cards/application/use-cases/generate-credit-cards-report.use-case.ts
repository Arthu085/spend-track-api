import { Inject, Injectable } from '@nestjs/common';
import { recordStatusLabel } from '@shared/application/i18n';
import {
  REPORT_GENERATOR,
  type ReportCell,
  type ReportColumn,
  type ReportGeneratorPort,
  type ReportTranslate,
} from '@shared/application/ports';
import {
  REPORT_MONEY_WIDTH,
  REPORT_QUERY_LIMIT,
  REPORT_STATUS_WIDTH,
  assertReportRowCount,
  compareText,
  type OwnedReportRequest,
} from '@shared/application/reports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import {
  CREDIT_CARD_REPOSITORY,
  type CreditCardRepository,
} from '../../domain/repositories/credit-card.repository';
import {
  CreditCardStatements,
  availableLimitOf,
  type CreditCardWithBalance,
} from '../services/credit-card-statements';

export interface GenerateCreditCardsReportInput extends OwnedReportRequest {
  includeInactive?: boolean;
}

@Injectable()
export class GenerateCreditCardsReportUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepository: CreditCardRepository,
    private readonly statements: CreditCardStatements,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateCreditCardsReportInput): Promise<Buffer> {
    const { orientation, timeZone, issuedBy, translate } = input;

    const { items, total } = await this.cardRepository.findAllPaginatedByOwner(
      input.ownerId,
      0,
      REPORT_QUERY_LIMIT,
      { status: input.includeInactive ? undefined : RecordStatus.ACTIVE },
    );

    assertReportRowCount(total);

    const cards = await this.statements.withBalances(
      [...items].sort((a, b) => compareText(a.name, b.name) || a.id - b.id),
    );

    return this.reportGenerator.generate({
      title: translate('credit_cards.report.title'),
      orientation,
      columns: buildColumns(translate),
      rows: cards.map((card) => buildRow(card, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  const dayWidth = { LANDSCAPE: 70, PORTRAIT: 51 };

  return [
    { heading: translate('credit_cards.report.name'), width: '*' },
    { heading: translate('credit_cards.report.closing_day'), width: dayWidth },
    { heading: translate('credit_cards.report.due_day'), width: dayWidth },
    {
      heading: translate('credit_cards.report.credit_limit'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('credit_cards.report.outstanding'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('credit_cards.report.available_limit'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('credit_cards.report.status'),
      width: REPORT_STATUS_WIDTH,
    },
  ];
}

function buildRow(
  entry: CreditCardWithBalance,
  translate: ReportTranslate,
): ReportCell[] {
  const { card, balance } = entry;

  return [
    card.name,
    String(card.closingDay),
    String(card.dueDay),
    { cents: card.creditLimit },
    { cents: balance.outstanding },
    { cents: availableLimitOf(entry) },
    recordStatusLabel(card.status, translate),
  ];
}
