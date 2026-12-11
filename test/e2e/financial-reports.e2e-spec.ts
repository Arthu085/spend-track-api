import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  AUDIT_LOG_PORT,
  REPORT_GENERATOR,
  type AuditLogPort,
  type ReportCell,
  type ReportGeneratorPort,
} from '@shared/application/ports';
import { AuditOutcome } from '@shared/domain/enums/audit-outcome.enum';
import { REPORT_THROTTLE_LIMIT } from '@shared/presentation/throttling';
import { type AuthAgent, createAuthAgent } from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';
import { readBinary } from './helpers/read-binary';

const TIME_ZONE = 'America/Sao_Paulo';

const REPORTS = [
  ['/api/transactions/reports/list', 'transactions', 'Transaction'],
  ['/api/recurrences/reports/list', 'recurrences', 'Recurrence'],
  ['/api/accounts/reports/list', 'accounts', 'Account'],
  ['/api/credit-cards/reports/list', 'credit-cards', 'CreditCard'],
  [
    '/api/credit-cards/reports/purchases',
    'credit-card-purchases',
    'CreditCardPurchase',
  ],
  ['/api/investments/reports/list', 'investments', 'Investment'],
] as const;

interface ErrorBody {
  message: string | string[];
}

interface Created {
  uuid: string;
}

describe('Financial reports (e2e)', () => {
  let app: INestApplication<App>;
  let owner: AuthAgent;
  let admin: AuthAgent;
  let checking: Created;
  let savings: Created;
  let card: Created;
  let category: Created;

  beforeEach(async () => {
    app = await createTestApp();
    owner = await createAuthAgent(app, await createIsolatedUser(app));
    admin = await createAuthAgent(app, await createIsolatedUser(app));

    await seed();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  async function create(path: string, body: object): Promise<Created> {
    const response = await owner.post(`/api/${path}`).send(body).expect(201);

    return (response.body as { data: Created }).data;
  }

  const createAccount = (name: string, type: string) =>
    create('accounts', {
      name,
      type,
      openingBalance: '1000.00',
      openingBalanceDate: '2026-01-01',
    });

  async function seed(): Promise<void> {
    checking = await createAccount('Nubank', 'CHECKING');
    savings = await createAccount('Poupança', 'SAVINGS');
    category = await create('transaction-categories', {
      name: 'Pets',
      kind: 'EXPENSE',
      color: '#123456',
    });
    card = await create('credit-cards', {
      name: 'Visa',
      creditLimit: '5000.00',
      closingDay: 5,
      dueDay: 12,
    });

    await create('transactions', {
      type: 'EXPENSE',
      description: 'Groceries',
      amount: '250.40',
      date: '2026-10-31',
      state: 'COMPLETED',
      accountUuid: checking.uuid,
      categoryUuid: category.uuid,
    });
    await create('transactions', {
      type: 'TRANSFER',
      description: 'Savings',
      amount: '100.00',
      date: '2026-11-01',
      state: 'COMPLETED',
      accountUuid: checking.uuid,
      destinationAccountUuid: savings.uuid,
    });
    await create('recurrences', {
      type: 'EXPENSE',
      description: 'Rent',
      amount: '1500.00',
      frequency: 'MONTHLY',
      startDate: '2026-10-15',
      accountUuid: savings.uuid,
      categoryUuid: category.uuid,
    });
    await create('credit-card-purchases', {
      cardUuid: card.uuid,
      categoryUuid: category.uuid,
      description: 'Shoes',
      amount: '300.00',
      purchaseDate: '2026-10-29',
      installmentCount: 3,
    });
    await create('investments', {
      name: 'Trip',
      type: 'GOAL',
      targetAmount: '5000.00',
    });
  }

  const getReport = (
    path: string,
    query: Record<string, string> = {},
    agent = owner,
  ) => agent.get(path).query({ timeZone: TIME_ZONE, ...query });

  async function printedRows(
    path: string,
    query: Record<string, string> = {},
  ): Promise<ReportCell[][]> {
    const generate = jest.spyOn(
      app.get<ReportGeneratorPort>(REPORT_GENERATOR, { strict: false }),
      'generate',
    );

    await readBinary(getReport(path, query)).expect(200);

    const [report] = generate.mock.lastCall ?? [];

    return report?.rows ?? [];
  }

  it.each(REPORTS)(
    '%s returns an audited, uncached PDF in both orientations',
    async (path, name, subject) => {
      const record = jest.spyOn(
        app.get<AuditLogPort>(AUDIT_LOG_PORT),
        'record',
      );

      for (const [orientation, mediaBox] of [
        ['LANDSCAPE', '[0 0 841.89 595.28]'],
        ['PORTRAIT', '[0 0 595.28 841.89]'],
      ]) {
        const response = await readBinary(
          getReport(path, { orientation }),
        ).expect(200);

        const pdf = (response.body as Buffer).toString('latin1');

        expect(response.headers).toMatchObject({
          'content-type': 'application/pdf',
          'cache-control': 'no-store',
          'content-disposition': `inline; filename="${name}-report.pdf"`,
        });
        expect(pdf.startsWith('%PDF-')).toBe(true);
        expect(pdf).toContain(`/MediaBox ${mediaBox}`);
      }

      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: `${subject}.report`,
          outcome: AuditOutcome.SUCCESS,
        }),
      );
    },
  );

  it.each(REPORTS)(
    "%s requires a session and never prints another user's records",
    async (path) => {
      await request(app.getHttpServer())
        .get(path)
        .query({ timeZone: TIME_ZONE })
        .expect(401);

      const response = await getReport(path, {}, admin)
        .set('x-lang', 'en')
        .expect(422);

      expect((response.body as ErrorBody).message).toBe(
        'No records match the selected filters',
      );
    },
  );

  it('filters transactions by inclusive period, type, state, account, and category', async () => {
    const path = '/api/transactions/reports/list';

    const manual = { state: 'COMPLETED' };

    const descriptions = async (query: Record<string, string>) =>
      (await printedRows(path, { ...manual, ...query })).map(
        ([, description]) => description,
      );

    await expect(descriptions({})).resolves.toEqual(['Savings', 'Groceries']);
    await expect(
      descriptions({ from: '2026-10-31', to: '2026-10-31' }),
    ).resolves.toEqual(['Groceries']);
    await expect(descriptions({ type: 'TRANSFER' })).resolves.toEqual([
      'Savings',
    ]);
    await expect(descriptions({ accountUuid: savings.uuid })).resolves.toEqual([
      'Savings',
    ]);
    await expect(
      descriptions({ categoryUuid: category.uuid }),
    ).resolves.toEqual(['Groceries']);
  });

  it('filters purchases by period, card, and category', async () => {
    const path = '/api/credit-cards/reports/purchases';

    await expect(
      printedRows(path, {
        from: '2026-10-29',
        to: '2026-10-29',
        cardUuid: card.uuid,
        categoryUuid: category.uuid,
      }),
    ).resolves.toHaveLength(1);
    await getReport(path, { from: '2026-10-30', to: '2026-10-30' }).expect(422);
    await getReport(path, { cardUuid: randomUUID() }).expect(422);
  });

  it('filters recurrences by type and state', async () => {
    const path = '/api/recurrences/reports/list';

    await expect(
      printedRows(path, { type: 'EXPENSE', state: 'ACTIVE' }),
    ).resolves.toHaveLength(1);
    await getReport(path, { type: 'INCOME' }).expect(422);
    await getReport(path, { state: 'ENDED' }).expect(422);
  });

  it('prints current balances and adds inactive accounts only when asked to', async () => {
    const path = '/api/accounts/reports/list';

    await owner
      .put(`/api/accounts/${savings.uuid}/status`)
      .send({ status: 'INACTIVE' })
      .expect(200);

    const summary = async (query: Record<string, string>) =>
      (await printedRows(path, query)).map((row) => [row[0], row[4]]);

    await expect(summary({})).resolves.toEqual([['Nubank', { cents: 64960 }]]);
    await expect(summary({ includeInactive: 'true' })).resolves.toEqual([
      ['Nubank', { cents: 64960 }],
      ['Poupança', { cents: 110000 }],
    ]);
    await getReport(path, { type: 'CASH' }).expect(422);
  });

  it.each([
    ['/api/transactions/reports/list', { from: '2026-11-01' }, 'to'],
    ['/api/transactions/reports/list', { type: 'GIFT' }, 'type'],
    ['/api/credit-cards/reports/purchases', { cardUuid: 'nope' }, 'cardUuid'],
    ['/api/recurrences/reports/list', { state: 'OPEN' }, 'state'],
    ['/api/accounts/reports/list', { timeZone: 'Mars/Phobos' }, 'timeZone'],
    [
      '/api/credit-cards/reports/list',
      { includeInactive: 'yes' },
      'includeInactive',
    ],
    ['/api/investments/reports/list', { type: 'GIFT' }, 'type'],
  ])('%s rejects %p with 400', async (path, query, field) => {
    const response = await getReport(path, query).expect(400);

    expect((response.body as ErrorBody).message).toEqual([
      expect.stringContaining(field),
    ]);
  });

  it('limits how many reports a client generates per minute', async () => {
    const path = '/api/transactions/reports/list';

    for (let count = 0; count < REPORT_THROTTLE_LIMIT; count += 1) {
      await getReport(path, { categoryUuid: randomUUID() }).expect(422);
    }

    await getReport(path).expect(429);
  });
});
