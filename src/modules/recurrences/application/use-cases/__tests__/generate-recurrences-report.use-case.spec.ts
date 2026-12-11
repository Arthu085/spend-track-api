import type { ReportGeneratorPort } from '@shared/application/ports';
import { ReportEmptyError } from '@shared/domain/errors';
import { buildCreditCard } from '@test/support/builders/credit-card.builder';
import { buildInvestment } from '@test/support/builders/investment.builder';
import { buildRecurrence } from '@test/support/builders/recurrence.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { RecurrenceEntity } from '../../../domain/entities/recurrence.entity';
import { RecurrenceState } from '../../../domain/enums/recurrence-state.enum';
import { RecurrenceType } from '../../../domain/enums/recurrence-type.enum';
import type { RecurrenceRepository } from '../../../domain/repositories/recurrence.repository';
import { GenerateRecurrencesReportUseCase } from '../generate-recurrences-report.use-case';

function setup(items: RecurrenceEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateRecurrencesReportUseCase(
    mockOf<RecurrenceRepository>({ findAllPaginatedByOwner }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateRecurrencesReportUseCase', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-10T12:00:00Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("reads the owner's matching recurrences as of today", async () => {
    const { useCase, findAllPaginatedByOwner } = setup([buildRecurrence()]);

    await useCase.execute({
      ...buildOwnedReportRequest(),
      type: RecurrenceType.EXPENSE,
      state: RecurrenceState.ACTIVE,
    });

    expect(findAllPaginatedByOwner).toHaveBeenCalledWith(
      7,
      0,
      2001,
      '2026-12-10',
      { type: RecurrenceType.EXPENSE, state: RecurrenceState.ACTIVE },
    );
  });

  it('orders by description and prints the target, next date, and effective state', async () => {
    const { useCase, generate } = setup([
      buildRecurrence({
        id: 2,
        description: 'Streaming',
        account: null,
        creditCard: buildCreditCard(),
        endDate: '2026-11-30',
      }),
      buildRecurrence({ id: 3, description: 'Água' }),
      buildRecurrence({
        id: 1,
        description: 'Reserve',
        type: RecurrenceType.INVESTMENT_CONTRIBUTION,
        investment: buildInvestment(),
        category: null,
      }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    expect(generate.mock.calls[0][0].rows).toEqual([
      [
        'Água',
        't:transactions.type.expense',
        't:recurrences.frequency.monthly',
        'Pets',
        'Checking',
        { calendarDate: '2026-12-15' },
        't:recurrences.state.active',
        { cents: -150000 },
      ],
      [
        'Reserve',
        't:recurrences.type.investment_contribution',
        't:recurrences.frequency.monthly',
        null,
        'Checking » Emergency reserve',
        { calendarDate: '2026-12-15' },
        't:recurrences.state.active',
        { cents: 150000 },
      ],
      [
        'Streaming',
        't:transactions.type.expense',
        't:recurrences.frequency.monthly',
        'Pets',
        'Visa',
        null,
        't:recurrences.state.ended',
        { cents: -150000 },
      ],
    ]);
  });

  it('rejects an empty result without generating a PDF', async () => {
    const { useCase, generate } = setup([]);

    await expect(
      useCase.execute(buildOwnedReportRequest()),
    ).rejects.toBeInstanceOf(ReportEmptyError);
    expect(generate).not.toHaveBeenCalled();
  });
});
