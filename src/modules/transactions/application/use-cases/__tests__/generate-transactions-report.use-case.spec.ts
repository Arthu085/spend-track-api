import type { ReportGeneratorPort } from '@shared/application/ports';
import { ReportEmptyError } from '@shared/domain/errors';
import { buildAccount } from '@test/support/builders/account.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import { buildTransaction } from '@test/support/builders/transaction.builder';
import type { TransactionEntity } from '../../../domain/entities/transaction.entity';
import { TransactionState } from '../../../domain/enums/transaction-state.enum';
import { TransactionType } from '../../../domain/enums/transaction-type.enum';
import type { TransactionRepository } from '../../../domain/repositories/transaction.repository';
import { GenerateTransactionsReportUseCase } from '../generate-transactions-report.use-case';

function setup(items: TransactionEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateTransactionsReportUseCase(
    mockOf<TransactionRepository>({ findAllPaginatedByOwner }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateTransactionsReportUseCase', () => {
  it("reads the owner's matching transactions, one past the limit, and prints the period", async () => {
    const { useCase, findAllPaginatedByOwner, generate } = setup([
      buildTransaction(),
    ]);

    await useCase.execute({
      ...buildOwnedReportRequest(),
      period: { from: '2026-11-01', to: '2026-11-30' },
      type: TransactionType.EXPENSE,
      state: TransactionState.PLANNED,
      accountUuid: 'account-uuid',
      categoryUuid: 'category-uuid',
    });

    expect(findAllPaginatedByOwner).toHaveBeenCalledWith(7, 0, 2001, {
      from: '2026-11-01',
      to: '2026-11-30',
      type: TransactionType.EXPENSE,
      state: TransactionState.PLANNED,
      accountUuid: 'account-uuid',
      categoryUuid: 'category-uuid',
    });
    expect(generate.mock.calls[0][0]).toMatchObject({
      title: 't:transactions.report.title',
      subtitle: {
        label: 't:transactions.report.period',
        from: '2026-11-01',
        to: '2026-11-30',
      },
      orientation: 'PORTRAIT',
      issue: { issuedBy: 'Jane Doe', timeZone: 'America/Sao_Paulo' },
    });
  });

  it('prints expenses as negative amounts and transfers with both accounts', async () => {
    const { useCase, generate } = setup([
      buildTransaction(),
      buildTransaction({
        type: TransactionType.TRANSFER,
        description: 'Savings',
        destinationAccount: buildAccount({ name: 'Reserve' }),
        category: null,
        state: TransactionState.COMPLETED,
      }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    const { subtitle, rows } = generate.mock.calls[0][0];

    expect(subtitle).toBeUndefined();
    expect(rows).toEqual([
      [
        { calendarDate: '2026-10-29' },
        'Groceries',
        't:transactions.type.expense',
        'Pets',
        'Checking',
        't:transactions.state.planned',
        { cents: -25040 },
      ],
      [
        { calendarDate: '2026-10-29' },
        'Savings',
        't:transactions.type.transfer',
        null,
        'Checking » Reserve',
        't:transactions.state.completed',
        { cents: 25040 },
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
