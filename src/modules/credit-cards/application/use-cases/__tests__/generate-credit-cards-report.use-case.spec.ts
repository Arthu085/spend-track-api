import type { ReportGeneratorPort } from '@shared/application/ports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { ReportEmptyError } from '@shared/domain/errors';
import { buildCreditCard } from '@test/support/builders/credit-card.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { CreditCardEntity } from '../../../domain/entities/credit-card.entity';
import type { CreditCardRepository } from '../../../domain/repositories/credit-card.repository';
import type { CreditCardStatements } from '../../services/credit-card-statements';
import { GenerateCreditCardsReportUseCase } from '../generate-credit-cards-report.use-case';

function setup(items: CreditCardEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateCreditCardsReportUseCase(
    mockOf<CreditCardRepository>({ findAllPaginatedByOwner }),
    mockOf<CreditCardStatements>({
      withBalances: (cards) =>
        Promise.resolve(
          cards.map((card) => ({
            card,
            balance: { outstanding: 120000, creditBalance: 1000 },
          })),
        ),
    }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateCreditCardsReportUseCase', () => {
  it.each([
    [undefined, RecordStatus.ACTIVE],
    [true, undefined],
  ])(
    'with includeInactive %p, filters by the status %p',
    async (includeInactive, status) => {
      const { useCase, findAllPaginatedByOwner } = setup([buildCreditCard()]);

      await useCase.execute({ ...buildOwnedReportRequest(), includeInactive });

      expect(findAllPaginatedByOwner).toHaveBeenCalledWith(7, 0, 2001, {
        status,
      });
    },
  );

  it('orders by name and prints the outstanding amount and available limit', async () => {
    const { useCase, generate } = setup([
      buildCreditCard({ id: 1, name: 'Visa' }),
      buildCreditCard({ id: 2, name: 'Élo' }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    const { rows } = generate.mock.calls[0][0];

    expect(rows.map(([name]) => name)).toEqual(['Élo', 'Visa']);
    expect(rows[1]).toEqual([
      'Visa',
      '5',
      '12',
      { cents: 500000 },
      { cents: 120000 },
      { cents: 381000 },
      't:enums.record_status.active',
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
