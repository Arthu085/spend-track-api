import type { AccountLedgerRegistry } from '@modules/accounts';
import {
  buildCreditCard,
  buildCreditCardInvoice,
} from '@test/support/builders/credit-card.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { CreditCardInvoiceEntity } from '../../../domain/entities/credit-card-invoice.entity';
import type { CreditCardInvoiceRepository } from '../../../domain/repositories/credit-card-invoice.repository';
import type { CreditCardPaymentRepository } from '../../../domain/repositories/credit-card-payment.repository';
import { CreditCardInvoiceAssigner } from '../credit-card-invoice-assigner';
import { CreditCardPaymentLedger } from '../credit-card-payment-ledger';
import { CreditCardPendingOperationSources } from '../credit-card-pending-operation-sources';
import { CreditCardStatements } from '../credit-card-statements';

describe('CreditCardPendingOperationSources', () => {
  const source = (count: number, total: number) => ({
    summarize: jest.fn().mockResolvedValue({ count, total }),
    cancel: jest.fn().mockResolvedValue(undefined),
  });

  it('reports nothing pending without a source', async () => {
    await expect(
      new CreditCardPendingOperationSources().summarize(1, 4),
    ).resolves.toEqual({ count: 0, total: 0 });
  });

  it('adds up every source and cancels on all of them', async () => {
    const sources = new CreditCardPendingOperationSources();
    const first = source(2, 11180);
    const second = source(1, 2190);

    sources.register(first);
    sources.register(second);

    await expect(sources.summarize(1, 4)).resolves.toEqual({
      count: 3,
      total: 13370,
    });

    await sources.cancel(1, 4);

    expect(first.cancel).toHaveBeenCalledWith(1, 4);
    expect(second.cancel).toHaveBeenCalledWith(1, 4);
  });
});

describe('CreditCardInvoiceAssigner', () => {
  const card = buildCreditCard({ id: 4, closingDay: 5, dueDay: 12 });

  function setup(stored: CreditCardInvoiceEntity[] = []) {
    const create = jest.fn((invoice: CreditCardInvoiceEntity) =>
      Promise.resolve(invoice),
    );

    const repository = mockOf<CreditCardInvoiceRepository>({
      findByCardAndReferenceMonth: jest.fn((_: number, month: string) =>
        Promise.resolve(
          stored.find((invoice) => invoice.referenceMonth === month) ?? null,
        ),
      ),
      create,
    });

    return { assigner: new CreditCardInvoiceAssigner(repository), create };
  }

  it('creates consecutive invoices from the settings, across the year', async () => {
    const { assigner, create } = setup();

    const invoices = await assigner.invoicesFrom(card, '2026-11-20', 3);

    expect(
      invoices.map(({ referenceMonth, closingDate, dueDate }) => [
        referenceMonth,
        closingDate,
        dueDate,
      ]),
    ).toEqual([
      ['2026-12-01', '2026-12-05', '2026-12-12'],
      ['2027-01-01', '2027-01-05', '2027-01-12'],
      ['2027-02-01', '2027-02-05', '2027-02-12'],
    ]);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it('bills a purchase on the closing day from the next invoice on', async () => {
    const { assigner } = setup();

    const invoices = await assigner.invoicesFrom(
      buildCreditCard({ id: 4, closingDay: 3, dueDay: 10 }),
      '2026-10-03',
      10,
    );

    expect(
      invoices
        .slice(0, 3)
        .map(({ closingDate, dueDate }) => [closingDate, dueDate]),
    ).toEqual([
      ['2026-11-03', '2026-11-10'],
      ['2026-12-03', '2026-12-10'],
      ['2027-01-03', '2027-01-10'],
    ]);
    expect(invoices[9].dueDate).toBe('2027-08-10');
  });

  it('reuses stored invoices and skips one that its snapshot already closed', async () => {
    const closedEarlier = buildCreditCardInvoice({
      uuid: 'stored-nov',
      card,
      referenceMonth: '2026-11-01',
      closingDate: '2026-10-20',
      dueDate: '2026-11-12',
    });

    const storedDec = buildCreditCardInvoice({
      uuid: 'stored-dec',
      card,
      referenceMonth: '2026-12-01',
      closingDate: '2026-12-05',
      dueDate: '2026-12-12',
    });

    const { assigner, create } = setup([closedEarlier, storedDec]);

    const invoices = await assigner.invoicesFrom(card, '2026-10-29', 1);

    expect(invoices.map(({ uuid }) => uuid)).toEqual(['stored-dec']);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('CreditCardStatements', () => {
  const visa = buildCreditCard({ id: 1 });
  const master = buildCreditCard({ id: 2, uuid: 'master' });

  function setup() {
    const findTotals = jest.fn().mockResolvedValue([
      {
        invoice: buildCreditCardInvoice({ id: 10, card: visa }),
        charges: 1000,
        credits: 0,
        paid: 0,
      },
    ]);

    return {
      findTotals,
      statements: new CreditCardStatements(
        mockOf<CreditCardInvoiceRepository>({ findTotals }),
      ),
    };
  }

  it('balances each card with its own invoices', async () => {
    const { statements, findTotals } = setup();

    const result = await statements.withBalances([visa, master]);

    expect(findTotals).toHaveBeenCalledWith(1, { cardIds: [1, 2] });
    expect(result.map(({ balance }) => balance.outstanding)).toEqual([1000, 0]);
  });

  it('skips the query without cards', async () => {
    const { statements, findTotals } = setup();

    await expect(statements.withBalances([])).resolves.toEqual([]);
    await expect(statements.forOwner(1, [])).resolves.toEqual([]);
    expect(findTotals).not.toHaveBeenCalled();
  });

  it('finds the statement of a stored invoice', async () => {
    const { statements } = setup();

    await expect(
      statements.ofInvoice(buildCreditCardInvoice({ id: 10, card: visa })),
    ).resolves.toMatchObject({ outstanding: 1000 });
    await expect(
      statements.ofInvoice(buildCreditCardInvoice({ id: 99, card: visa })),
    ).rejects.toThrow('Invoice statement must exist');
  });
});

describe('CreditCardPaymentLedger', () => {
  it('registers itself and takes completed payments out of their accounts', async () => {
    const register = jest.fn();

    const payments = mockOf<CreditCardPaymentRepository>({
      sumByAccount: jest.fn().mockResolvedValue(new Map([[3, 1500]])),
      existsForAccount: jest.fn().mockResolvedValue(true),
    });

    const ledger = new CreditCardPaymentLedger(
      payments,
      mockOf<AccountLedgerRegistry>({ register }),
    );

    ledger.onModuleInit();

    expect(register).toHaveBeenCalledWith(ledger);
    await expect(ledger.balanceChanges(1, [3])).resolves.toEqual(
      new Map([[3, -1500]]),
    );
    await expect(ledger.hasEntries(1, 3)).resolves.toBe(true);
  });
});

describe('CreditCardStatements with prospective charges', () => {
  it('adds the charges to stored and missing invoices, using earlier credit first', async () => {
    const card = buildCreditCard({ id: 4, closingDay: 5, dueDay: 12 });

    const stored = {
      invoice: buildCreditCardInvoice({ card, referenceMonth: '2026-11-01' }),
      charges: 10000,
      credits: 15000,
      paid: 0,
    };

    const statements = await new CreditCardStatements(
      mockOf<CreditCardInvoiceRepository>({
        findTotals: jest.fn().mockResolvedValue([stored]),
      }),
    ).forOwnerWithCharges(1, [
      { card, referenceMonth: '2026-11-01', amount: 2000 },
      { card, referenceMonth: '2026-12-01', amount: 2000 },
      { card, referenceMonth: '2027-01-01', amount: 2000 },
    ]);

    expect(
      statements.map(({ invoice, charges, outstanding }) => [
        invoice.referenceMonth,
        invoice.dueDate,
        charges,
        outstanding,
      ]),
    ).toEqual([
      ['2026-11-01', '2026-11-12', 12000, 0],
      ['2026-12-01', '2026-12-12', 2000, 0],
      ['2027-01-01', '2027-01-12', 2000, 1000],
    ]);
    expect(stored.charges).toBe(10000);
  });
});
