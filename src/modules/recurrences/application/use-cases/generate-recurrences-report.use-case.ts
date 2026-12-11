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
  compareText,
  type OwnedReportRequest,
} from '@shared/application/reports';
import { financeToday } from '@shared/domain/calendar';
import type { RecurrenceEntity } from '../../domain/entities/recurrence.entity';
import { RecurrenceType } from '../../domain/enums/recurrence-type.enum';
import {
  RECURRENCE_REPOSITORY,
  type RecurrenceListFilters,
  type RecurrenceRepository,
} from '../../domain/repositories/recurrence.repository';
import {
  recurrenceFrequencyLabel,
  recurrenceStateLabel,
  recurrenceTypeLabel,
} from '../services/recurrence-labels';

export interface GenerateRecurrencesReportInput
  extends OwnedReportRequest, Pick<RecurrenceListFilters, 'type' | 'state'> {}

@Injectable()
export class GenerateRecurrencesReportUseCase {
  constructor(
    @Inject(RECURRENCE_REPOSITORY)
    private readonly recurrenceRepository: RecurrenceRepository,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateRecurrencesReportInput): Promise<Buffer> {
    const { orientation, timeZone, issuedBy, translate } = input;
    const today = financeToday();

    const { items, total } =
      await this.recurrenceRepository.findAllPaginatedByOwner(
        input.ownerId,
        0,
        REPORT_QUERY_LIMIT,
        today,
        { type: input.type, state: input.state },
      );

    assertReportRowCount(total);

    const recurrences = [...items].sort(
      (a, b) => compareText(a.description, b.description) || a.id - b.id,
    );

    return this.reportGenerator.generate({
      title: translate('recurrences.report.title'),
      orientation,
      columns: buildColumns(translate),
      rows: recurrences.map((recurrence) =>
        buildRow(recurrence, today, translate),
      ),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  return [
    { heading: translate('recurrences.report.description'), width: '*' },
    {
      heading: translate('recurrences.report.type'),
      width: { LANDSCAPE: 75, PORTRAIT: 54 },
    },
    {
      heading: translate('recurrences.report.frequency'),
      width: { LANDSCAPE: 55, PORTRAIT: 46 },
    },
    { heading: translate('recurrences.report.category'), width: '*' },
    { heading: translate('recurrences.report.target'), width: '*' },
    {
      heading: translate('recurrences.report.next_occurrence'),
      width: REPORT_DATE_WIDTH,
    },
    {
      heading: translate('recurrences.report.state'),
      width: { LANDSCAPE: 55, PORTRAIT: 42 },
    },
    {
      heading: translate('recurrences.report.amount'),
      width: REPORT_MONEY_WIDTH,
      alignment: 'right',
    },
  ];
}

function buildRow(
  recurrence: RecurrenceEntity,
  today: string,
  translate: ReportTranslate,
): ReportCell[] {
  const { type, category, amount } = recurrence;
  const nextOccurrenceDate = recurrence.nextOccurrenceDate(today);

  return [
    recurrence.description,
    recurrenceTypeLabel(type, translate),
    recurrenceFrequencyLabel(recurrence.frequency, translate),
    category && transactionCategoryName(category, translate),
    targetName(recurrence),
    nextOccurrenceDate === null ? null : { calendarDate: nextOccurrenceDate },
    recurrenceStateLabel(recurrence.stateOn(today), translate),
    { cents: type === RecurrenceType.EXPENSE ? -amount : amount },
  ];
}

function targetName({
  account,
  creditCard,
  investment,
}: RecurrenceEntity): string {
  return [account, creditCard, investment]
    .flatMap((target) => (target ? [target.name] : []))
    .join(' » ');
}
