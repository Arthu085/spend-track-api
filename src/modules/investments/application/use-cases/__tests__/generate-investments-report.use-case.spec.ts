import type { ReportGeneratorPort } from '@shared/application/ports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { ReportEmptyError } from '@shared/domain/errors';
import { buildInvestment } from '@test/support/builders/investment.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { InvestmentEntity } from '../../../domain/entities/investment.entity';
import { InvestmentType } from '../../../domain/enums/investment-type.enum';
import type { InvestmentRepository } from '../../../domain/repositories/investment.repository';
import type { InvestmentValues } from '../../services/investment-values';
import { GenerateInvestmentsReportUseCase } from '../generate-investments-report.use-case';

const value = {
  contributed: 60000,
  withdrawn: 10000,
  adjusted: 500,
  current: 50500,
};

function setup(items: InvestmentEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateInvestmentsReportUseCase(
    mockOf<InvestmentRepository>({ findAllPaginatedByOwner }),
    mockOf<InvestmentValues>({
      withValues: (investments) =>
        Promise.resolve(
          investments.map((investment) => ({ investment, value })),
        ),
    }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateInvestmentsReportUseCase', () => {
  it.each([
    [undefined, RecordStatus.ACTIVE],
    [true, undefined],
  ])(
    'with includeInactive %p, filters by the status %p',
    async (includeInactive, status) => {
      const { useCase, findAllPaginatedByOwner } = setup([buildInvestment()]);

      await useCase.execute({
        ...buildOwnedReportRequest(),
        type: InvestmentType.GOAL,
        includeInactive,
      });

      expect(findAllPaginatedByOwner).toHaveBeenCalledWith(7, 0, 2001, {
        type: InvestmentType.GOAL,
        status,
      });
    },
  );

  it('orders by name and prints the progress only with a target', async () => {
    const { useCase, generate } = setup([
      buildInvestment({ id: 1, name: 'Trip', targetAmount: 100000 }),
      buildInvestment({ id: 2, name: 'Ações' }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    const values = [{ cents: 60000 }, { cents: 10000 }, { cents: 50500 }];

    expect(generate.mock.calls[0][0].rows).toEqual([
      [
        'Ações',
        't:investments.type.reserve',
        ...values,
        null,
        null,
        't:enums.record_status.active',
      ],
      [
        'Trip',
        't:investments.type.reserve',
        ...values,
        { cents: 100000 },
        '50%',
        't:enums.record_status.active',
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
