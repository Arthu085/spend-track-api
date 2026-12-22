import { TransactionType } from '@modules/transactions';
import { buildAccount } from '@test/support/builders/account.builder';
import { buildTransaction } from '@test/support/builders/transaction.builder';
import {
  EMPTY_FLOWS,
  monthlyChanges,
  projectMonths,
  transactionFlowsByMonth,
} from '../month-projection';

const MONTHS = ['2026-12-01', '2027-01-01'];

describe('month projection', () => {
  it('chains each month from the closing of the previous one', () => {
    const [first, second] = projectMonths(100000, [
      { ...EMPTY_FLOWS, income: 500000, expenses: 240000 },
      {
        ...EMPTY_FLOWS,
        creditCards: 110000,
        investments: 30000,
        transfers: -5000,
      },
    ]);

    expect(first).toMatchObject({
      opening: 100000,
      result: 260000,
      closing: 360000,
    });
    expect(second).toMatchObject({
      opening: 360000,
      result: -145000,
      closing: 215000,
    });
  });

  it('turns running totals into the change of each month', () => {
    expect(monthlyChanges([500, 800, 800, 300])).toEqual([500, 300, 0, -500]);
  });

  it('counts overdue transactions in the first month and ignores other accounts', () => {
    const active = buildAccount({ id: 1 });
    const archived = buildAccount({ id: 2 });

    const flows = transactionFlowsByMonth(
      [
        buildTransaction({
          type: TransactionType.EXPENSE,
          amount: 1000,
          date: '2026-10-10',
          account: active,
        }),
        buildTransaction({
          type: TransactionType.INCOME,
          amount: 5000,
          date: '2027-01-05',
          account: active,
        }),
        buildTransaction({
          type: TransactionType.INCOME,
          amount: 7000,
          date: '2027-01-05',
          account: archived,
        }),
        buildTransaction({
          type: TransactionType.TRANSFER,
          amount: 300,
          date: '2027-01-06',
          account: active,
          destinationAccount: archived,
          category: null,
        }),
      ],
      new Set([1]),
      MONTHS,
    );

    expect(flows).toEqual([
      { ...EMPTY_FLOWS, expenses: 1000 },
      { ...EMPTY_FLOWS, income: 5000, transfers: -300 },
    ]);
  });

  it('cancels out a transfer between active accounts', () => {
    const [flows] = transactionFlowsByMonth(
      [
        buildTransaction({
          type: TransactionType.TRANSFER,
          amount: 300,
          date: '2026-12-20',
          account: buildAccount({ id: 1 }),
          destinationAccount: buildAccount({ id: 2 }),
          category: null,
        }),
      ],
      new Set([1, 2]),
      MONTHS,
    );

    expect(flows).toEqual(EMPTY_FLOWS);
  });
});
