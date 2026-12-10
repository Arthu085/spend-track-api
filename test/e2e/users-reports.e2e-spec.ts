import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { DataSource } from 'typeorm';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '@modules/users/domain/repositories/user.repository';
import { AUDIT_LOG_PORT, type AuditLogPort } from '@shared/application/ports';
import { AuditOutcome } from '@shared/domain/enums/audit-outcome.enum';
import { REPORT_THROTTLE_LIMIT } from '@shared/presentation/throttling';
import { buildUser } from '@test/support/builders/user.builder';
import {
  type AuthAgent,
  createAuthAgent,
  type SupertestTest,
} from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';

const REPORT_PATH = '/api/users/reports/list';

interface ErrorBody {
  statusCode: number;
  message: string | string[];
}

const readBinary = (test: SupertestTest) =>
  test.buffer(true).parse((response, callback) => {
    const chunks: Buffer[] = [];

    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => callback(null, Buffer.concat(chunks)));
  });

describe('Users reports (e2e)', () => {
  let app: INestApplication<App>;
  let agent: AuthAgent;
  let adminUuid: string;

  beforeEach(async () => {
    app = await createTestApp();
    agent = await createAuthAgent(app);

    const me = await agent.get('/api/users/me').expect(200);

    adminUuid = (me.body as { data: { uuid: string } }).data.uuid;
  });

  afterEach(async () => {
    await app.close();
  });

  const getReport = (query: Record<string, string | string[]> = {}) =>
    agent.get(REPORT_PATH).query({ timeZone: 'America/Sao_Paulo', ...query });

  async function expectPdf(test: SupertestTest) {
    const response = await readBinary(test).expect(200);
    const body = response.body as Buffer;

    expect(response.headers['content-type']).toBe('application/pdf');
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');

    return response;
  }

  it('returns an uncached inline PDF without the response envelope', async () => {
    const response = await expectPdf(getReport());

    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['content-disposition']).toBe(
      'inline; filename="users-report.pdf"',
    );
    expect(Number(response.headers['content-length'])).toBe(
      (response.body as Buffer).length,
    );
  });

  it('audits the request', async () => {
    const record = jest.spyOn(app.get<AuditLogPort>(AUDIT_LOG_PORT), 'record');

    await expectPdf(getReport());

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'User.report',
        outcome: AuditOutcome.SUCCESS,
      }),
    );
  });

  it('accepts one userUuids value, repeated values, and every filter at once', async () => {
    await expectPdf(getReport({ userUuids: adminUuid }));
    await expectPdf(getReport({ userUuids: [adminUuid, randomUUID()] }));
    await expectPdf(
      getReport({
        userUuids: adminUuid,
        includeInactive: 'true',
        createdFrom: '1000-01-01',
        createdTo: '9999-12-31',
      }),
    );
  });

  it.each([
    [{}, '[0 0 841.89 595.28]'],
    [{ orientation: 'LANDSCAPE' }, '[0 0 841.89 595.28]'],
    [{ orientation: 'PORTRAIT' }, '[0 0 595.28 841.89]'],
  ])('prints the pages for %p', async (query, mediaBox) => {
    const response = await expectPdf(getReport(query));

    expect((response.body as Buffer).toString('latin1')).toContain(
      `/MediaBox ${mediaBox}`,
    );
  });

  it('rejects an unauthenticated request with 401', async () => {
    await request(app.getHttpServer())
      .get(REPORT_PATH)
      .query({ timeZone: 'UTC' })
      .expect(401);
  });

  it('rejects a user without READ on USER with 403', async () => {
    const credentials = await createIsolatedUser(app);

    await app
      .get<DataSource>(getDataSourceToken())
      .query(
        'DELETE FROM user_roles WHERE user_id = (SELECT id FROM users WHERE email = $1)',
        [credentials.email],
      );

    const userAgent = await createAuthAgent(app, credentials);

    await userAgent.get(REPORT_PATH).query({ timeZone: 'UTC' }).expect(403);
  });

  it.each([
    [{ timeZone: '' }, 'fuso horário IANA válido'],
    [{ timeZone: '+03:00' }, 'fuso horário IANA válido'],
    [{ timeZone: 'Mars/Phobos' }, 'fuso horário IANA válido'],
    [{ createdFrom: '2026-11-01' }, 'createdTo é obrigatório'],
    [
      { createdFrom: '2026-11-02', createdTo: '2026-11-01' },
      'createdTo não pode ser anterior ao campo createdFrom',
    ],
    [{ userUuids: 'nope' }, 'userUuids deve ser um UUID válido'],
    [
      { userUuids: Array.from({ length: 101 }, () => randomUUID()) },
      'userUuids deve conter no máximo 100 itens',
    ],
    [{ includeInactive: 'yes' }, 'includeInactive deve ser um valor booleano'],
    [{ orientation: 'sideways' }, 'orientation'],
  ])('rejects %p with a translated 400', async (query, message) => {
    const response = await getReport(query).expect(400);

    expect((response.body as ErrorBody).message).toEqual(
      expect.arrayContaining([expect.stringContaining(message)]),
    );
  });

  it('requires the time zone', async () => {
    const response = await agent.get(REPORT_PATH).expect(400);

    expect((response.body as ErrorBody).message).toEqual([
      'O campo timeZone é obrigatório',
    ]);
  });

  it.each([
    ['pt-BR', 'Nenhum usuário encontrado com os filtros informados'],
    ['en', 'No users match the selected filters'],
  ])('answers 422 in %s when no user matches', async (language, message) => {
    const response = await getReport({ userUuids: randomUUID() })
      .set('x-lang', language)
      .expect(422);

    expect(response.headers['content-type']).toContain('application/json');
    expect((response.body as ErrorBody).message).toBe(message);
  });

  it('answers 422 when more than 2,000 users match', async () => {
    jest
      .spyOn(app.get<UserRepository>(USER_REPOSITORY), 'findAllForReport')
      .mockResolvedValue(
        Array.from({ length: 2001 }, (_, id) => buildUser({ id })),
      );

    const response = await getReport().expect(422);

    expect((response.body as ErrorBody).message).toBe(
      'O relatório permite no máximo 2000 usuários; refine os filtros',
    );
  });

  it('limits how many reports a client generates per minute', async () => {
    for (let count = 0; count < REPORT_THROTTLE_LIMIT; count += 1) {
      await getReport({ userUuids: randomUUID() }).expect(422);
    }

    await getReport().expect(429);
  });

  it('lists inactive users along with active ones only when includeInactive is sent', async () => {
    const name = `Inactive ${randomUUID()}`;

    const roles = await agent.get('/api/roles').expect(200);

    const created = await agent
      .post('/api/users')
      .send({
        name,
        email: `${randomUUID()}@example.com`,
        password: 'StrongPass123!',
        roleUuids: [(roles.body as { data: { uuid: string }[] }).data[0].uuid],
      })
      .expect(201);

    const { uuid } = (created.body as { data: { uuid: string } }).data;

    await agent
      .put(`/api/users/${uuid}/status`)
      .send({ status: 'INACTIVE' })
      .expect(200);

    const totalWith = async (query: Record<string, string>) => {
      const response = await agent
        .get('/api/users')
        .query({ name, ...query })
        .expect(200);

      return (response.body as { meta: { total: number } }).meta.total;
    };

    await expect(totalWith({})).resolves.toBe(0);
    await expect(totalWith({ includeInactive: 'false' })).resolves.toBe(0);
    await expect(totalWith({ includeInactive: 'true' })).resolves.toBe(1);
    await expect(
      totalWith({ includeInactive: 'true', status: 'ACTIVE' }),
    ).resolves.toBe(0);

    await getReport({ userUuids: uuid }).expect(422);
    await expectPdf(getReport({ userUuids: uuid, includeInactive: 'true' }));
  });
});
