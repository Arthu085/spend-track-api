import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { type AuthAgent, createAuthAgent } from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';

interface EnvelopeBody<T> {
  data: T;
  meta?: { total: number; page: number; limit: number };
}

interface FlattenedValidationErrorBody {
  statusCode: number;
  error: string;
  message: string[];
}

function dataOf<T>(body: unknown): T {
  return (body as EnvelopeBody<T>).data;
}

describe('List sorting (e2e)', () => {
  let app: INestApplication<App>;
  let agent: AuthAgent;
  let investmentUuid: string;

  beforeAll(async () => {
    app = await createTestApp();
    agent = await createAuthAgent(app, await createIsolatedUser(app));

    for (const name of ['Alpha', 'Zulu', 'Mike']) {
      await agent
        .post('/api/accounts')
        .send({
          name,
          type: 'CHECKING',
          openingBalance: '0.00',
          openingBalanceDate: '2026-01-01',
        })
        .expect(201);
    }

    investmentUuid = dataOf<{ uuid: string }>(
      (
        await agent
          .post('/api/investments')
          .send({ name: 'Reserve', type: 'RESERVE' })
          .expect(201)
      ).body,
    ).uuid;
  });

  afterAll(async () => {
    await app.close();
  });

  it('sorts accounts before pagination', async () => {
    const names = async (sortOrder: 'ASC' | 'DESC', page: number) =>
      dataOf<Array<{ name: string }>>(
        (
          await agent
            .get(
              `/api/accounts?sortBy=name&sortOrder=${sortOrder}&limit=2&page=${page}`,
            )
            .expect(200)
        ).body,
      ).map(({ name }) => name);

    expect([...(await names('ASC', 1)), ...(await names('ASC', 2))]).toEqual([
      'Alpha',
      'Mike',
      'Zulu',
    ]);
    expect([...(await names('DESC', 1)), ...(await names('DESC', 2))]).toEqual([
      'Zulu',
      'Mike',
      'Alpha',
    ]);
  });

  const listings = () => [
    { path: '/api/accounts', sortBy: 'openingBalance' },
    { path: '/api/credit-cards', sortBy: 'creditLimit' },
    { path: '/api/credit-card-purchases', sortBy: 'category' },
    { path: '/api/investments', sortBy: 'type' },
    { path: `/api/investments/${investmentUuid}/movements`, sortBy: 'amount' },
    { path: '/api/transactions', sortBy: 'account' },
    { path: '/api/transaction-categories', sortBy: 'scope' },
    { path: '/api/recurrences', sortBy: 'state' },
  ];

  it('accepts every listing sort field with either direction', async () => {
    for (const { path, sortBy } of listings()) {
      await agent.get(`${path}?sortBy=${sortBy}&sortOrder=DESC`).expect(200);
      await agent.get(`${path}?sortBy=${sortBy}`).expect(200);
    }
  });

  it('rejects invalid and repeated sorting parameters with localized validation', async () => {
    for (const { path, sortBy } of listings()) {
      for (const query of [
        'sortBy=password',
        'sortOrder=asc',
        `sortBy=${sortBy}&sortBy=${sortBy}`,
      ]) {
        const response = await agent
          .get(`${path}?${query}`)
          .set('x-lang', 'en')
          .expect(400);

        const property = query.startsWith('sortBy') ? 'sortBy' : 'sortOrder';

        expect((response.body as FlattenedValidationErrorBody).message).toEqual(
          [`The ${property} field has an invalid value`],
        );
      }
    }
  });
});
