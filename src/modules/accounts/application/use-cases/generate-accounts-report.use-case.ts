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
  REPORT_DATE_WIDTH,
  REPORT_MONEY_WIDTH,
  REPORT_QUERY_LIMIT,
  REPORT_STATUS_WIDTH,
  assertReportRowCount,
  compareText,
  type OwnedReportRequest,
} from '@shared/application/reports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import type { AccountEntity } from '../../domain/entities/account.entity';
import type { AccountType } from '../../domain/enums/account-type.enum';
import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../domain/repositories/account.repository';
import {
  ACCOUNT_LEDGERS,
  type AccountLedger,
} from '../ports/account-ledger.port';
import { accountTypeLabel } from '../services/account-type-label';
import { withCurrentBalances } from '../services/with-current-balances';

export interface GenerateAccountsReportInput extends OwnedReportRequest {
  type?: AccountType;
  includeInactive?: boolean;
}

@Injectable()
export class GenerateAccountsReportUseCase {
  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepository: AccountRepository,
    @Inject(ACCOUNT_LEDGERS)
    private readonly accountLedger: AccountLedger,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateAccountsReportInput): Promise<Buffer> {
    const { ownerId, orientation, timeZone, issuedBy, translate } = input;

    const { items, total } =
      await this.accountRepository.findAllPaginatedByOwner(
        ownerId,
        0,
        REPORT_QUERY_LIMIT,
        {
          type: input.type,
          status: input.includeInactive ? undefined : RecordStatus.ACTIVE,
        },
      );

    assertReportRowCount(total);

    const accounts = await withCurrentBalances(
      this.accountLedger,
      ownerId,
      items,
    );

    accounts.sort((a, b) => compareText(a.name, b.name) || a.id - b.id);

    return this.reportGenerator.generate({
      title: translate('accounts.report.title'),
      orientation,
      columns: buildColumns(translate),
      rows: accounts.map((account) => buildRow(account, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  return [
    { heading: translate('accounts.report.name'), width: '*' },
    {
      heading: translate('accounts.report.type'),
      width: { LANDSCAPE: 120, PORTRAIT: 90 },
    },
    {
      heading: translate('accounts.report.opening_balance_date'),
      width: REPORT_DATE_WIDTH,
    },
    {
      heading: translate('accounts.report.opening_balance'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('accounts.report.current_balance'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
    {
      heading: translate('accounts.report.status'),
      width: REPORT_STATUS_WIDTH,
    },
  ];
}

function buildRow(
  account: AccountEntity,
  translate: ReportTranslate,
): ReportCell[] {
  return [
    account.name,
    accountTypeLabel(account.type, translate),
    { calendarDate: account.openingBalanceDate },
    { cents: account.openingBalance },
    { cents: account.currentBalance },
    recordStatusLabel(account.status, translate),
  ];
}
