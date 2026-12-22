import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import {
  addMonthsToDate,
  financeToday,
  firstDayOf,
  monthOf,
  shiftMonth,
} from '@shared/domain/calendar';
import { type AuthAgent, createAuthAgent } from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';

interface Figures {
  opening: string;
  income: string;
  expenses: string;
  creditCards: string;
  investments: string;
  transfers: string;
  result: string;
  closing: string;
}

interface Simulation {
  months: Array<{
    month: string;
    baseline: Figures;
    simulated: Figures;
    entries: Array<{ description: string; amount: string }>;
  }>;
  remainingInstallments: Array<{ installments: number; amount: string }>;
}

function dataOf<T>(response: { body: unknown }): T {
  return (response.body as { data: T }).data;
}

const uuidOf = (response: { body: unknown }): string =>
  dataOf<{ uuid: string }>(response).uuid;

describe('Simulations (e2e)', () => {
  let app: INestApplication<App>;
  let agent: AuthAgent;
  let account: string;
  let category: string;
  let card: string;
  let investment: string;

  const nextMonth = firstDayOf(shiftMonth(monthOf(financeToday()), 1));
  const dayNextMonth = `${nextMonth.slice(0, 8)}10`;

  beforeAll(async () => {
    process.env.THROTTLE_LIMIT = '100000';
    process.env.AUTH_THROTTLE_LIMIT = '100000';
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const create = async (path: string, body: object): Promise<string> =>
    uuidOf(await agent.post(`/api/${path}`).send(body).expect(201));

  const simulate = async (items: object[]): Promise<Simulation> =>
    dataOf<Simulation>(
      await agent.post('/api/simulations').send({ items }).expect(200),
    );

  beforeEach(async () => {
    agent = await createAuthAgent(app, await createIsolatedUser(app));
    account = await create('accounts', {
      name: 'Bank',
      type: 'CHECKING',
      openingBalance: '1000.00',
      openingBalanceDate: '2025-01-01',
    });
    category = await create('transaction-categories', {
      name: 'Home',
      kind: 'EXPENSE',
    });
    card = await create('credit-cards', {
      name: 'Visa',
      creditLimit: '5000.00',
      closingDay: 5,
      dueDay: 12,
    });
    investment = await create('investments', {
      name: 'Reserve',
      type: 'RESERVE',
    });

    const salary = await create('transaction-categories', {
      name: 'Pay',
      kind: 'INCOME',
    });

    await create('recurrences', {
      type: 'INCOME',
      description: 'Salary',
      amount: '5000.00',
      frequency: 'MONTHLY',
      startDate: dayNextMonth,
      accountUuid: account,
      categoryUuid: salary,
    });
    await create('recurrences', {
      type: 'EXPENSE',
      description: 'Streaming',
      amount: '55.90',
      frequency: 'MONTHLY',
      startDate: financeToday(),
      creditCardUuid: card,
      categoryUuid: category,
    });
    await create('credit-card-purchases', {
      cardUuid: card,
      categoryUuid: category,
      description: 'Shoes',
      amount: '100.00',
      purchaseDate: financeToday(),
      installmentCount: 3,
    });
  });

  it('matches the dashboard for every registered month', async () => {
    const { months } = await simulate([]);

    expect(months).toHaveLength(13);

    for (const { month, baseline } of months) {
      const { year, month: number } = monthOf(month);

      const { balances } = dataOf<{ balances: { available: string } }>(
        await agent
          .get(`/api/dashboard?year=${year}&month=${number}`)
          .expect(200),
      );

      expect([month, baseline.closing]).toEqual([month, balances.available]);
    }
  });

  it('predicts exactly what registering the same items produces, storing nothing', async () => {
    const before = await simulate([]);

    const predicted = await simulate([
      {
        type: 'CARD_PURCHASE',
        description: 'Notebook',
        amount: '3500.00',
        startDate: dayNextMonth,
        creditCardUuid: card,
        installmentCount: 15,
      },
      {
        type: 'EXPENSE',
        description: 'Gym',
        amount: '120.00',
        startDate: dayNextMonth,
        frequency: 'MONTHLY',
        endDate: addMonthsToDate(dayNextMonth, 5),
      },
      {
        type: 'EXPENSE',
        description: 'Music',
        amount: '21.90',
        startDate: dayNextMonth,
        frequency: 'WEEKLY',
        creditCardUuid: card,
      },
      {
        type: 'INVESTMENT',
        description: 'Reserve',
        amount: '200.00',
        startDate: dayNextMonth,
        frequency: 'MONTHLY',
      },
    ]);

    expect(predicted.months.map(({ baseline }) => baseline)).toEqual(
      before.months.map(({ baseline }) => baseline),
    );
    expect(predicted.remainingInstallments).toHaveLength(1);
    expect((await simulate([])).months).toEqual(before.months);

    await create('credit-card-purchases', {
      cardUuid: card,
      categoryUuid: category,
      description: 'Notebook',
      amount: '3500.00',
      purchaseDate: dayNextMonth,
      installmentCount: 15,
    });
    await create('recurrences', {
      type: 'EXPENSE',
      description: 'Gym',
      amount: '120.00',
      frequency: 'MONTHLY',
      startDate: dayNextMonth,
      endDate: addMonthsToDate(dayNextMonth, 5),
      accountUuid: account,
      categoryUuid: category,
    });
    await create('recurrences', {
      type: 'EXPENSE',
      description: 'Music',
      amount: '21.90',
      frequency: 'WEEKLY',
      startDate: dayNextMonth,
      creditCardUuid: card,
      categoryUuid: category,
    });
    await create('recurrences', {
      type: 'INVESTMENT_CONTRIBUTION',
      description: 'Reserve',
      amount: '200.00',
      frequency: 'MONTHLY',
      startDate: dayNextMonth,
      accountUuid: account,
      investmentUuid: investment,
    });

    const registered = await simulate([]);

    expect(registered.months.map(({ baseline }) => baseline)).toEqual(
      predicted.months.map(({ simulated }) => simulated),
    );
  });

  it("hides another user's card and rejects a month that has passed", async () => {
    const purchase = {
      type: 'CARD_PURCHASE',
      description: 'Notebook',
      amount: '3500.00',
      startDate: dayNextMonth,
      creditCardUuid: card,
      installmentCount: 2,
    };

    const stranger = await createAuthAgent(app, await createIsolatedUser(app));

    await stranger
      .post('/api/simulations')
      .send({ items: [purchase] })
      .expect(404);
    await agent
      .post('/api/simulations')
      .send({ items: [{ ...purchase, startDate: '2025-01-10' }] })
      .expect(422);
  });
});
