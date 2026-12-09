import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { FINANCE_NAME_MAX_LENGTH } from '@shared/domain/constraints';
import { type AuthAgent, createAuthAgent } from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';

interface TransactionCategoryShape {
  uuid: string;
  name: string;
  scope: string;
  kind: string;
}

interface PaginatedBody {
  data: TransactionCategoryShape[];
  meta: { total: number; page: number; limit: number };
}

describe('Transaction category name filter (e2e)', () => {
  let app: INestApplication<App>;
  let owner: AuthAgent;
  let stranger: AuthAgent;

  beforeAll(async () => {
    app = await createTestApp();
    owner = await createAuthAgent(app, await createIsolatedUser(app));
    stranger = await createAuthAgent(app, await createIsolatedUser(app));

    await owner
      .post('/api/transaction-categories')
      .send({ name: 'Ração do Pet', kind: 'EXPENSE' })
      .expect(201);
    await stranger
      .post('/api/transaction-categories')
      .send({ name: 'Ração extra', kind: 'EXPENSE' })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  async function list(query: string, language: string): Promise<PaginatedBody> {
    const response = await owner
      .get(`/api/transaction-categories?${query}`)
      .set('Accept-Language', language)
      .expect(200);

    return response.body as PaginatedBody;
  }

  it('matches a global category by its pt-BR name, ignoring case and accents', async () => {
    const body = await list('name=SAUDE', 'pt-BR');

    expect(body.data).toEqual([
      expect.objectContaining({ name: 'Saúde', scope: 'GLOBAL' }),
    ]);
    expect(body.meta.total).toBe(1);
  });

  it('matches a global category by its en name only in en', async () => {
    const english = await list('name=health', 'en');
    const portuguese = await list('name=health', 'pt-BR');

    expect(english.data).toEqual([
      expect.objectContaining({ name: 'Health', scope: 'GLOBAL' }),
    ]);
    expect(portuguese.data).toEqual([]);
    expect(portuguese.meta.total).toBe(0);
  });

  it('matches only the caller personal categories by stored name', async () => {
    const body = await list(`name=${encodeURIComponent('ração')}`, 'pt-BR');

    expect(body.data).toEqual([
      expect.objectContaining({ name: 'Ração do Pet', scope: 'PERSONAL' }),
    ]);
    expect(body.meta.total).toBe(1);
  });

  it('returns an empty page when nothing matches', async () => {
    const body = await list('name=nothing-matches-this', 'en');

    expect(body.data).toEqual([]);
    expect(body.meta).toMatchObject({ total: 0, page: 1 });
  });

  it('combines the name with kind and pagination', async () => {
    const body = await list(
      'name=presentes&kind=INCOME&page=1&limit=1',
      'pt-BR',
    );

    expect(body.data).toEqual([
      expect.objectContaining({ name: 'Presentes recebidos', kind: 'INCOME' }),
    ]);
    expect(body.meta).toMatchObject({ total: 1, page: 1, limit: 1 });

    const pages = await list('name=presentes&page=2&limit=1', 'pt-BR');

    expect(pages.data).toHaveLength(1);
    expect(pages.meta).toMatchObject({ total: 2, page: 2, limit: 1 });
  });

  it('ignores a blank name and rejects one longer than a category name', async () => {
    const all = await list('', 'en');
    const blank = await list('name=%20%20', 'en');

    expect(blank.meta.total).toBe(all.meta.total);

    await owner
      .get(
        `/api/transaction-categories?name=${'a'.repeat(FINANCE_NAME_MAX_LENGTH + 1)}`,
      )
      .expect(400);
  });
});
