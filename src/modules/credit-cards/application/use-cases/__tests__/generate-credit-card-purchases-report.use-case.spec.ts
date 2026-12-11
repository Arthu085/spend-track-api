import type { ReportGeneratorPort } from '@shared/application/ports';
import { ReportEmptyError } from '@shared/domain/errors';
import {
  buildCreditCardInvoice,
  buildCreditCardPurchase,
} from '@test/support/builders/credit-card.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { CreditCardPurchaseEntity } from '../../../domain/entities/credit-card-purchase.entity';
import type { CreditCardPurchaseRepository } from '../../../domain/repositories/credit-card-purchase.repository';
import { GenerateCreditCardPurchasesReportUseCase } from '../generate-credit-card-purchases-report.use-case';

function setup(items: CreditCardPurchaseEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateCreditCardPurchasesReportUseCase(
    mockOf<CreditCardPurchaseRepository>({ findAllPaginatedByOwner }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateCreditCardPurchasesReportUseCase', () => {
  it("reads the owner's matching purchases and prints the period", async () => {
    const { useCase, findAllPaginatedByOwner, generate } = setup([
      buildCreditCardPurchase(),
    ]);

    await useCase.execute({
      ...buildOwnedReportRequest(),
      period: { from: '2026-10-01', to: '2026-10-31' },
      cardUuid: 'card-uuid',
      categoryUuid: 'category-uuid',
    });

    expect(findAllPaginatedByOwner).toHaveBeenCalledWith(7, 0, 2001, {
      from: '2026-10-01',
      to: '2026-10-31',
      cardUuid: 'card-uuid',
      categoryUuid: 'category-uuid',
    });
    expect(generate.mock.calls[0][0].subtitle).toEqual({
      label: 't:credit_cards.purchases_report.period',
      from: '2026-10-01',
      to: '2026-10-31',
    });
  });

  it('prints the installment count and the refunded amount, if any', async () => {
    const { useCase, generate } = setup([
      buildCreditCardPurchase(),
      buildCreditCardPurchase({
        refunds: [
          {
            uuid: 'refund-uuid',
            amount: 5000,
            date: '2026-10-30',
            invoice: buildCreditCardInvoice(),
          },
        ],
      }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    const row = [
      { calendarDate: '2026-10-29' },
      'Shoes',
      'Visa',
      'Pets',
      '1x',
      { cents: 30000 },
    ];

    expect(generate.mock.calls[0][0].rows).toEqual([
      [...row, null],
      [...row, { cents: 5000 }],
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
