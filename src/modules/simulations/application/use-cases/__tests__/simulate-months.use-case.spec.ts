import type { AccountLedger, AccountRepository } from '@modules/accounts';
import {
  CreditCardInstallmentsExceedAmountError,
  InactiveCreditCardError,
  type CreditCardEntity,
  type CreditCardInvoiceAssigner,
  type CreditCardRepository,
  type CreditCardStatements,
  type InvoiceStatement,
} from '@modules/credit-cards';
import type { InvestmentMovementRepository } from '@modules/investments';
import {
  RecurrenceFrequency,
  type RecurrenceCardChargeRepository,
} from '@modules/recurrences';
import type { TransactionRepository } from '@modules/transactions';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { buildAccount } from '@test/support/builders/account.builder';
import {
  buildCreditCard,
  buildCreditCardInvoice,
  buildInvoiceStatement,
} from '@test/support/builders/credit-card.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import { SimulatedItemType } from '../../../domain/enums/simulated-item-type.enum';
import { SimulatedItemBeforeCurrentMonthError } from '../../../domain/errors/simulated-item-before-current-month.error';
import {
  SimulatedEntries,
  type SimulatedItem,
} from '../../services/simulated-entries';
import { SimulateMonthsUseCase } from '../simulate-months.use-case';

const item = (overrides: Partial<SimulatedItem> = {}): SimulatedItem => ({
  type: SimulatedItemType.EXPENSE,
  description: 'Gym',
  amount: 12000,
  startDate: '2027-01-10',
  endDate: null,
  frequency: RecurrenceFrequency.MONTHLY,
  creditCardUuid: null,
  installmentCount: 1,
  ...overrides,
});

describe('SimulateMonthsUseCase', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-22T15:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  interface Records {
    card?: CreditCardEntity;
    statements?: InvoiceStatement[];
    simulatedStatements?: InvoiceStatement[];
    movements?: Record<string, number>;
    chargesDue?: Record<string, number>;
  }

  function build({
    card = buildCreditCard(),
    statements = [],
    simulatedStatements = [],
    movements = {},
    chargesDue = {},
  }: Records = {}) {
    const forOwnerWithCharges = jest
      .fn()
      .mockResolvedValue(simulatedStatements);

    const useCase = new SimulateMonthsUseCase(
      mockOf<AccountRepository>({
        findAllByOwner: jest
          .fn()
          .mockResolvedValue([buildAccount({ id: 1, openingBalance: 100000 })]),
      }),
      mockOf<AccountLedger>({
        balanceChanges: jest.fn().mockResolvedValue(new Map()),
      }),
      mockOf<TransactionRepository>({
        findAllPlannedUntil: jest.fn().mockResolvedValue([]),
      }),
      mockOf<InvestmentMovementRepository>({
        sumAccountChanges: jest.fn(
          (_: number, __: readonly number[], { until }: { until?: string }) =>
            Promise.resolve(new Map([[1, movements[until ?? ''] ?? 0]])),
        ),
      }),
      mockOf<RecurrenceCardChargeRepository>({
        findPlannedDueThrough: jest.fn((_: number, month: string) =>
          Promise.resolve({
            items: [],
            count: 0,
            total: chargesDue[month] ?? 0,
          }),
        ),
      }),
      mockOf<CreditCardStatements>({
        forOwner: jest.fn().mockResolvedValue(statements),
        forOwnerWithCharges,
      }),
      new SimulatedEntries(
        mockOf<CreditCardRepository>({
          findByUuidForOwner: jest.fn().mockResolvedValue(card),
        }),
        mockOf<CreditCardInvoiceAssigner>({
          referenceMonthFor: jest.fn((_, date: string) =>
            Promise.resolve(`${date.slice(0, 7)}-01`),
          ),
        }),
      ),
    );

    return {
      forOwnerWithCharges,
      run: (items: SimulatedItem[]) => useCase.execute({ ownerId: 1, items }),
    };
  }

  it('returns the current month and the twelve after it, unchanged without items', async () => {
    const { months } = await build().run([]);

    expect(months).toHaveLength(13);
    expect(months[0].month).toBe('2026-12-01');
    expect(months[12].month).toBe('2027-12-01');
    expect(months.every(({ entries }) => entries.length === 0)).toBe(true);
    expect(months.map(({ simulated }) => simulated)).toEqual(
      months.map(({ baseline }) => baseline),
    );
  });

  it('adds each simulated item to its own row and leaves the baseline alone', async () => {
    const { months } = await build().run([
      item(),
      item({ type: SimulatedItemType.INCOME, amount: 50000, frequency: null }),
      item({ type: SimulatedItemType.INVESTMENT, amount: 20000 }),
      item({ creditCardUuid: 'card-uuid', amount: 5000 }),
    ]);

    expect(months[0].simulated).toEqual(months[0].baseline);
    expect(months[1].baseline).toMatchObject({ result: 0, closing: 100000 });
    expect(months[1].simulated).toMatchObject({
      income: 50000,
      expenses: 12000,
      investments: 20000,
      creditCards: 5000,
      result: 13000,
      closing: 113000,
    });
    expect(months[2].simulated).toMatchObject({
      opening: 113000,
      income: 0,
      result: -37000,
      closing: 76000,
    });
  });

  it('groups weekly occurrences and stops at the end date', async () => {
    const { months } = await build().run([
      item({
        frequency: RecurrenceFrequency.WEEKLY,
        startDate: '2027-01-04',
        endDate: '2027-02-05',
      }),
    ]);

    expect(months[1].entries).toEqual([
      expect.objectContaining({ amount: 48000, occurrences: 4 }),
    ]);
    expect(months[2].entries).toEqual([
      expect.objectContaining({ amount: 12000, occurrences: 1 }),
    ]);
    expect(months[3].entries).toEqual([]);
  });

  it('bills a purchase through the invoice statements and reports what is left after the horizon', async () => {
    const { run, forOwnerWithCharges } = build({
      simulatedStatements: [
        buildInvoiceStatement({
          invoice: buildCreditCardInvoice({ referenceMonth: '2027-01-01' }),
          outstanding: 10003,
        }),
      ],
    });

    const { months, remainingInstallments } = await run([
      item({
        type: SimulatedItemType.CARD_PURCHASE,
        description: 'Notebook',
        amount: 150003,
        frequency: null,
        creditCardUuid: 'card-uuid',
        installmentCount: 15,
      }),
    ]);

    expect(months[1].entries).toEqual([
      {
        type: SimulatedItemType.CARD_PURCHASE,
        description: 'Notebook',
        amount: 10003,
        occurrences: 1,
        installment: { number: 1, count: 15 },
      },
    ]);
    expect(months[1].simulated.creditCards).toBe(10003);
    expect(months[1].baseline.creditCards).toBe(0);
    expect(remainingInstallments).toEqual([
      { description: 'Notebook', installments: 3, amount: 30000 },
    ]);

    const [[, charges]] = forOwnerWithCharges.mock.calls as [
      [number, Array<{ referenceMonth: string; amount: number }>],
    ];

    expect(charges).toHaveLength(15);
    expect(charges[14]).toMatchObject({
      referenceMonth: '2028-03-01',
      amount: 10000,
    });
  });

  it('splits registered contributions, planned charges, and invoices by month', async () => {
    const { months } = await build({
      movements: { '2026-12-31': -1000, '2027-01-31': -4000 },
      chargesDue: { '2026-12-01': 500, '2027-01-01': 700 },
      statements: [
        buildInvoiceStatement({
          invoice: buildCreditCardInvoice({ referenceMonth: '2026-11-01' }),
          outstanding: 2000,
        }),
        buildInvoiceStatement({
          invoice: buildCreditCardInvoice({ referenceMonth: '2027-01-01' }),
          outstanding: 9000,
        }),
      ],
    }).run([]);

    expect(months[0].baseline).toMatchObject({
      investments: 1000,
      creditCards: 2500,
    });
    expect(months[1].baseline).toMatchObject({
      investments: 3000,
      creditCards: 9200,
    });
  });

  it('accepts a date earlier in the current month and rejects the month before', async () => {
    const { run } = build();

    await expect(
      run([item({ startDate: '2026-12-01' })]),
    ).resolves.toBeDefined();
    await expect(run([item({ startDate: '2026-11-30' })])).rejects.toThrow(
      SimulatedItemBeforeCurrentMonthError,
    );
  });

  it('rejects an archived card and installments below one cent', async () => {
    const purchase = item({
      type: SimulatedItemType.CARD_PURCHASE,
      frequency: null,
      creditCardUuid: 'card-uuid',
      amount: 2,
      installmentCount: 3,
    });

    await expect(
      build({ card: buildCreditCard({ status: RecordStatus.INACTIVE }) }).run([
        purchase,
      ]),
    ).rejects.toThrow(InactiveCreditCardError);
    await expect(build().run([purchase])).rejects.toThrow(
      CreditCardInstallmentsExceedAmountError,
    );
  });
});
