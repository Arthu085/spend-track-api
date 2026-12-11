import { Inject, Injectable } from '@nestjs/common';
import { transactionCategoryName } from '@modules/transaction-categories';
import {
  REPORT_GENERATOR,
  type ReportCell,
  type ReportColumn,
  type ReportGeneratorPort,
  type ReportTranslate,
} from '@shared/application/ports';
import {
  REPORT_DATE_WIDTH,
  REPORT_MONEY_WIDTH,
  REPORT_QUERY_LIMIT,
  assertReportRowCount,
  type OwnedReportRequest,
  type ReportDateRange,
} from '@shared/application/reports';
import type { CreditCardPurchaseEntity } from '../../domain/entities/credit-card-purchase.entity';
import {
  CREDIT_CARD_PURCHASE_REPOSITORY,
  type CreditCardPurchaseListFilters,
  type CreditCardPurchaseRepository,
} from '../../domain/repositories/credit-card-purchase.repository';

export interface GenerateCreditCardPurchasesReportInput
  extends
    OwnedReportRequest,
    Pick<CreditCardPurchaseListFilters, 'cardUuid' | 'categoryUuid'> {
  period?: ReportDateRange;
}

@Injectable()
export class GenerateCreditCardPurchasesReportUseCase {
  constructor(
    @Inject(CREDIT_CARD_PURCHASE_REPOSITORY)
    private readonly purchaseRepository: CreditCardPurchaseRepository,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(
    input: GenerateCreditCardPurchasesReportInput,
  ): Promise<Buffer> {
    const { period, orientation, timeZone, issuedBy, translate } = input;

    const { items, total } =
      await this.purchaseRepository.findAllPaginatedByOwner(
        input.ownerId,
        0,
        REPORT_QUERY_LIMIT,
        {
          ...period,
          cardUuid: input.cardUuid,
          categoryUuid: input.categoryUuid,
        },
      );

    assertReportRowCount(total);

    return this.reportGenerator.generate({
      title: translate('credit_cards.purchases_report.title'),
      subtitle: period && {
        label: translate('credit_cards.purchases_report.period'),
        ...period,
      },
      orientation,
      columns: buildColumns(translate),
      rows: items.map((purchase) => buildRow(purchase, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  return [
    {
      heading: translate('credit_cards.purchases_report.purchase_date'),
      width: REPORT_DATE_WIDTH,
    },
    {
      heading: translate('credit_cards.purchases_report.description'),
      width: '*',
    },
    { heading: translate('credit_cards.purchases_report.card'), width: '*' },
    {
      heading: translate('credit_cards.purchases_report.category'),
      width: '*',
    },
    {
      heading: translate('credit_cards.purchases_report.installments'),
      width: { LANDSCAPE: 60, PORTRAIT: 51 },
    },
    {
      heading: translate('credit_cards.purchases_report.amount'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('credit_cards.purchases_report.refunded'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
  ];
}

function buildRow(
  purchase: CreditCardPurchaseEntity,
  translate: ReportTranslate,
): ReportCell[] {
  return [
    { calendarDate: purchase.purchaseDate },
    purchase.description,
    purchase.card.name,
    transactionCategoryName(purchase.category, translate),
    `${purchase.installmentCount}x`,
    { cents: purchase.amount },
    purchase.refunds.length > 0 ? { cents: purchase.refundedAmount } : null,
  ];
}
