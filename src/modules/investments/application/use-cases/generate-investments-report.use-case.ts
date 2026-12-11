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
import type { InvestmentType } from '../../domain/enums/investment-type.enum';
import {
  INVESTMENT_REPOSITORY,
  type InvestmentRepository,
} from '../../domain/repositories/investment.repository';
import { targetProgress } from '../../domain/valuation/investment-value';
import { investmentTypeLabel } from '../services/investment-type-label';
import {
  InvestmentValues,
  type InvestmentWithValue,
} from '../services/investment-values';

export interface GenerateInvestmentsReportInput extends OwnedReportRequest {
  type?: InvestmentType;
  includeInactive?: boolean;
}

@Injectable()
export class GenerateInvestmentsReportUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly investmentRepository: InvestmentRepository,
    private readonly values: InvestmentValues,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateInvestmentsReportInput): Promise<Buffer> {
    const { orientation, timeZone, issuedBy, translate } = input;

    const { items, total } =
      await this.investmentRepository.findAllPaginatedByOwner(
        input.ownerId,
        0,
        REPORT_QUERY_LIMIT,
        {
          type: input.type,
          status: input.includeInactive ? undefined : RecordStatus.ACTIVE,
        },
      );

    assertReportRowCount(total);

    const investments = await this.values.withValues(
      [...items].sort((a, b) => compareText(a.name, b.name) || a.id - b.id),
    );

    return this.reportGenerator.generate({
      title: translate('investments.report.title'),
      orientation,
      columns: buildColumns(translate),
      rows: investments.map((investment) => buildRow(investment, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  const moneyColumn = (heading: string): ReportColumn => ({
    heading,
    width: REPORT_MONEY_WIDTH,
    alignment: 'right',
  });

  return [
    { heading: translate('investments.report.name'), width: '*' },
    {
      heading: translate('investments.report.type'),
      width: { LANDSCAPE: 70, PORTRAIT: 53 },
    },
    moneyColumn(translate('investments.report.contributed')),
    moneyColumn(translate('investments.report.withdrawn')),
    moneyColumn(translate('investments.report.current_value')),
    moneyColumn(translate('investments.report.target_amount')),
    {
      heading: translate('investments.report.progress'),
      width: { LANDSCAPE: 55, PORTRAIT: 43 },
      alignment: 'right',
    },
    {
      heading: translate('investments.report.status'),
      width: REPORT_STATUS_WIDTH,
    },
  ];
}

function buildRow(
  { investment, value }: InvestmentWithValue,
  translate: ReportTranslate,
): ReportCell[] {
  const { targetAmount } = investment;

  return [
    investment.name,
    investmentTypeLabel(investment.type, translate),
    { cents: value.contributed },
    { cents: value.withdrawn },
    { cents: value.current },
    targetAmount === null ? null : { cents: targetAmount },
    targetAmount === null
      ? null
      : `${targetProgress(value.current, targetAmount).percent}%`,
    recordStatusLabel(investment.status, translate),
  ];
}
