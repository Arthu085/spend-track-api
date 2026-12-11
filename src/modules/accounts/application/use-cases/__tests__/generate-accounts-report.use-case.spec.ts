import type { ReportGeneratorPort } from '@shared/application/ports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { ReportEmptyError } from '@shared/domain/errors';
import { buildAccount } from '@test/support/builders/account.builder';
import {
  buildOwnedReportRequest,
  mockReportGenerator,
} from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { AccountEntity } from '../../../domain/entities/account.entity';
import { AccountType } from '../../../domain/enums/account-type.enum';
import type { AccountRepository } from '../../../domain/repositories/account.repository';
import type { AccountLedger } from '../../ports/account-ledger.port';
import { GenerateAccountsReportUseCase } from '../generate-accounts-report.use-case';

function setup(items: AccountEntity[]) {
  const findAllPaginatedByOwner = jest
    .fn()
    .mockResolvedValue({ items, total: items.length });

  const generate = mockReportGenerator();

  const useCase = new GenerateAccountsReportUseCase(
    mockOf<AccountRepository>({ findAllPaginatedByOwner }),
    mockOf<AccountLedger>({
      balanceChanges: jest.fn().mockResolvedValue(new Map([[1, -2550]])),
    }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  return { useCase, findAllPaginatedByOwner, generate };
}

describe('GenerateAccountsReportUseCase', () => {
  it.each([
    [undefined, RecordStatus.ACTIVE],
    [true, undefined],
  ])(
    'with includeInactive %p, filters by the status %p',
    async (includeInactive, status) => {
      const { useCase, findAllPaginatedByOwner } = setup([buildAccount()]);

      await useCase.execute({
        ...buildOwnedReportRequest(),
        type: AccountType.CHECKING,
        includeInactive,
      });

      expect(findAllPaginatedByOwner).toHaveBeenCalledWith(7, 0, 2001, {
        type: AccountType.CHECKING,
        status,
      });
    },
  );

  it('orders by name and prints opening and current balances', async () => {
    const { useCase, generate } = setup([
      buildAccount({ id: 1, name: 'Nubank', isDefault: true }),
      buildAccount({ id: 2, name: 'Íon', status: RecordStatus.INACTIVE }),
    ]);

    await useCase.execute(buildOwnedReportRequest());

    expect(generate.mock.calls[0][0].rows).toEqual([
      [
        'Íon',
        't:accounts.type.checking',
        { calendarDate: '2026-01-01' },
        { cents: 100000 },
        { cents: 100000 },
        't:enums.record_status.inactive',
      ],
      [
        'Nubank',
        't:accounts.type.checking',
        { calendarDate: '2026-01-01' },
        { cents: 100000 },
        { cents: 97450 },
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
