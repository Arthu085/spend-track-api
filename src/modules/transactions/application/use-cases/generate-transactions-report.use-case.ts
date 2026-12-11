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
import type { TransactionEntity } from '../../domain/entities/transaction.entity';
import { TransactionType } from '../../domain/enums/transaction-type.enum';
import {
  TRANSACTION_REPOSITORY,
  type TransactionListFilters,
  type TransactionRepository,
} from '../../domain/repositories/transaction.repository';
import {
  transactionStateLabel,
  transactionTypeLabel,
} from '../services/transaction-labels';

export interface GenerateTransactionsReportInput
  extends
    OwnedReportRequest,
    Pick<
      TransactionListFilters,
      'type' | 'state' | 'accountUuid' | 'categoryUuid'
    > {
  period?: ReportDateRange;
}

@Injectable()
export class GenerateTransactionsReportUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepository: TransactionRepository,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateTransactionsReportInput): Promise<Buffer> {
    const { period, orientation, timeZone, issuedBy, translate } = input;

    const { items, total } =
      await this.transactionRepository.findAllPaginatedByOwner(
        input.ownerId,
        0,
        REPORT_QUERY_LIMIT,
        {
          ...period,
          type: input.type,
          state: input.state,
          accountUuid: input.accountUuid,
          categoryUuid: input.categoryUuid,
        },
      );

    assertReportRowCount(total);

    return this.reportGenerator.generate({
      title: translate('transactions.report.title'),
      subtitle: period && {
        label: translate('transactions.report.period'),
        ...period,
      },
      orientation,
      columns: buildColumns(translate),
      rows: items.map((transaction) => buildRow(transaction, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  return [
    {
      heading: translate('transactions.report.date'),
      width: REPORT_DATE_WIDTH,
    },
    { heading: translate('transactions.report.description'), width: '*' },
    {
      heading: translate('transactions.report.type'),
      width: { LANDSCAPE: 70, PORTRAIT: 56 },
    },
    { heading: translate('transactions.report.category'), width: '*' },
    { heading: translate('transactions.report.account'), width: '*' },
    {
      heading: translate('transactions.report.state'),
      width: { LANDSCAPE: 60, PORTRAIT: 45 },
    },
    {
      heading: translate('transactions.report.amount'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
  ];
}

function buildRow(
  transaction: TransactionEntity,
  translate: ReportTranslate,
): ReportCell[] {
  const { type, account, destinationAccount, category, amount } = transaction;

  return [
    { calendarDate: transaction.date },
    transaction.description,
    transactionTypeLabel(type, translate),
    category && transactionCategoryName(category, translate),
    destinationAccount
      ? `${account.name} » ${destinationAccount.name}`
      : account.name,
    transactionStateLabel(transaction.state, translate),
    { cents: type === TransactionType.EXPENSE ? -amount : amount },
  ];
}
