import { randomUUID } from 'node:crypto';
import { INestApplication, type Type } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AccountsModule } from '@modules/accounts/accounts.module';
import {
  USER_ABILITY_REPOSITORY,
  type UserAbilityRepository,
} from '@modules/authorization';
import { RoleEnum } from '@modules/authorization/domain/enums/role.enum';
import { RoleOrmEntity } from '@modules/authorization/infrastructure/persistence/entities/role.orm-entity';
import { BudgetsModule } from '@modules/budgets/budgets.module';
import { CreditCardsModule } from '@modules/credit-cards/credit-cards.module';
import { DashboardModule } from '@modules/dashboard/dashboard.module';
import { InvestmentsModule } from '@modules/investments/investments.module';
import { RecurrencesModule } from '@modules/recurrences/recurrences.module';
import { TransactionCategoriesModule } from '@modules/transaction-categories/transaction-categories.module';
import { TransactionsModule } from '@modules/transactions/transactions.module';
import { UserOrmEntity } from '@modules/users/infrastructure/persistence/entities/user.orm-entity';
import { abilityPairKey } from '@shared/domain/authorization/ability-pair-key';
import type { AbilityPair } from '@shared/domain/authorization/ability-pair.type';
import { Subject } from '@shared/domain/authorization/subject';
import { Action } from '@shared/domain/enums/action.enum';
import { registeredRoutesOf } from '@test/support/http/registered-routes';
import {
  ADMIN_CREDENTIALS,
  type AuthAgent,
  type Credentials,
  createAuthAgent,
  type SupertestTest,
} from './helpers/auth-agent';
import { createTestApp } from './helpers/create-test-app';
import { createIsolatedUser } from './helpers/isolated-user';

interface ErrorBody {
  statusCode: number;
  requiredAbilities?: Array<{
    action: string;
    actionLabel: string;
    subject: string;
    subjectLabel: string;
  }>;
}

interface AccountShape {
  uuid: string;
}

const FINANCIAL_MODULES: Array<[Type, Subject]> = [
  [AccountsModule, Subject.ACCOUNT],
  [TransactionsModule, Subject.TRANSACTION],
  [TransactionCategoriesModule, Subject.TRANSACTION_CATEGORY],
  [RecurrencesModule, Subject.RECURRENCE],
  [CreditCardsModule, Subject.CREDIT_CARD],
  [InvestmentsModule, Subject.INVESTMENT],
  [BudgetsModule, Subject.BUDGET],
  [DashboardModule, Subject.DASHBOARD],
];

const ACTIONS_BY_METHOD: Record<string, Action[]> = {
  GET: [Action.READ],
  POST: [Action.CREATE, Action.READ],
  PATCH: [Action.UPDATE, Action.READ],
  PUT: [Action.UPDATE, Action.READ],
  DELETE: [Action.DELETE, Action.READ],
};

const FINANCIAL_ROUTES = FINANCIAL_MODULES.flatMap(([module, subject]) =>
  registeredRoutesOf(module).map(({ route }) => {
    const [method, path] = route.split(' ');

    return { method, path, subject };
  }),
);

// The guard runs before validation and lookups, so any well-formed path
// reaches it.
function concretePath(path: string): string {
  return `/api${path
    .replace(':year', '2026')
    .replace(':month', '12')
    .replace(/:[A-Za-z]+/g, () => randomUUID())}`;
}

function send(agent: AuthAgent, method: string, path: string): SupertestTest {
  const verb = method.toLowerCase() as keyof Omit<
    AuthAgent,
    'cookieHeader' | 'csrfToken'
  >;

  return verb === 'get' ? agent.get(path) : agent[verb](path).send({});
}

// Roles are fixed and shared by every spec running in parallel, so the
// missing-ability case uses a user without any role instead of editing the
// USER role's grants.
describe('Financial route abilities (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let roleless: Credentials;
  let rolelessAgent: AuthAgent;
  let restrictedUuid: string;
  let restrictedAgent: AuthAgent;

  const withheld = new Map<string, AbilityPair>();

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get<DataSource>(getDataSourceToken());
    roleless = await createIsolatedUser(app, []);
    rolelessAgent = await createAuthAgent(app, roleless);

    const restricted = await createIsolatedUser(app);

    restrictedAgent = await createAuthAgent(app, restricted);
    restrictedUuid = (
      await dataSource
        .getRepository(UserOrmEntity)
        .findOneOrFail({ where: { email: restricted.email } })
    ).uuid;

    // The USER role is shared by every spec running in parallel, so revoking
    // one of its grants is simulated for a single user by withholding that pair
    // from the abilities the guard resolves.
    const abilities = app.get<UserAbilityRepository>(USER_ABILITY_REPOSITORY);
    const resolve = abilities.findGrantedAbilities.bind(abilities);

    jest
      .spyOn(abilities, 'findGrantedAbilities')
      .mockImplementation(async (userUuid) => {
        const granted = await resolve(userUuid);
        const revoked = withheld.get(userUuid);

        return revoked
          ? granted.filter(
              (pair) => abilityPairKey(pair) !== abilityPairKey(revoked),
            )
          : granted;
      });
  });

  afterAll(async () => {
    await app.close();
  });

  async function grantRole(
    credentials: Credentials,
    role: RoleEnum,
  ): Promise<void> {
    const user = await dataSource
      .getRepository(UserOrmEntity)
      .findOneOrFail({ where: { email: credentials.email } });

    const { id: roleId } = await dataSource
      .getRepository(RoleOrmEntity)
      .findOneOrFail({ where: { name: role } });

    await dataSource
      .createQueryBuilder()
      .relation(UserOrmEntity, 'roles')
      .of(user.id)
      .add(roleId);
  }

  function missingOf(
    body: unknown,
  ): Array<{ action: string; subject: string }> {
    return ((body as ErrorBody).requiredAbilities ?? []).map(
      ({ action, subject }) => ({ action, subject }),
    );
  }

  it('covers every financial route', () => {
    expect(FINANCIAL_ROUTES).toHaveLength(73);
  });

  it.each(FINANCIAL_ROUTES)(
    '$method $path answers 403 with the abilities its method requires on $subject',
    async ({ method, path, subject }) => {
      const response = await send(
        rolelessAgent,
        method,
        concretePath(path),
      ).expect(403);

      const body = response.body as ErrorBody;

      expect(
        body.requiredAbilities?.map(({ action, subject }) => ({
          action,
          subject,
        })),
      ).toEqual(
        ACTIONS_BY_METHOD[method].map((action) => ({ action, subject })),
      );
    },
  );

  it('labels the missing financial abilities in the request language', async () => {
    const response = await rolelessAgent.post('/api/accounts').send({});

    expect(response.status).toBe(403);
    expect((response.body as ErrorBody).requiredAbilities).toEqual([
      {
        action: Action.CREATE,
        actionLabel: 'Criar',
        subject: Subject.ACCOUNT,
        subjectLabel: 'Conta',
      },
      {
        action: Action.READ,
        actionLabel: 'Ler',
        subject: Subject.ACCOUNT,
        subjectLabel: 'Conta',
      },
    ]);
  });

  it('grants access to own records once a role with the abilities is assigned, never to another user’s', async () => {
    const owner = await createAuthAgent(app, await createIsolatedUser(app));

    const ownerAccount = (
      (
        await owner
          .post('/api/accounts')
          .send({
            name: 'Owner bank',
            type: 'CHECKING',
            openingBalance: '10.00',
            openingBalanceDate: '2026-10-01',
          })
          .expect(201)
      ).body as { data: AccountShape }
    ).data;

    const grantee = await createIsolatedUser(app, []);
    const granteeAgent = await createAuthAgent(app, grantee);

    await granteeAgent.get('/api/accounts').expect(403);

    await grantRole(grantee, RoleEnum.USER);

    await granteeAgent.get('/api/accounts').expect(200);
    await granteeAgent
      .post('/api/accounts')
      .send({
        name: 'Grantee bank',
        type: 'CHECKING',
        openingBalance: '0.00',
        openingBalanceDate: '2026-10-01',
      })
      .expect(201);
    await granteeAgent.get(`/api/accounts/${ownerAccount.uuid}`).expect(404);

    const admin = await createAuthAgent(app, ADMIN_CREDENTIALS);

    await admin.get(`/api/accounts/${ownerAccount.uuid}`).expect(404);
    await admin
      .patch(`/api/accounts/${ownerAccount.uuid}`)
      .send({ name: 'Taken' })
      .expect(404);
  });

  it('requires CREATE to create a budget but only UPDATE to replace an existing one', async () => {
    await restrictedAgent
      .post('/api/budgets/2031/1')
      .send({ totalLimit: '10.00', categoryLimits: [] })
      .expect(201);

    withheld.set(restrictedUuid, {
      action: Action.CREATE,
      subject: Subject.BUDGET,
    });

    const denied = await restrictedAgent
      .post('/api/budgets/2031/2')
      .send({ totalLimit: '10.00', categoryLimits: [] })
      .expect(403);

    expect(missingOf(denied.body)).toEqual([
      { action: Action.CREATE, subject: Subject.BUDGET },
    ]);

    const replaced = await restrictedAgent
      .put('/api/budgets/2031/1')
      .send({ totalLimit: '20.00', categoryLimits: [] })
      .expect(200);

    expect(
      (replaced.body as { data: { totalLimit: string } }).data.totalLimit,
    ).toBe('20.00');
  });

  it('requires UPDATE, not CREATE, to confirm transactions in bulk', async () => {
    const items = [{ uuid: randomUUID() }];

    withheld.set(restrictedUuid, {
      action: Action.UPDATE,
      subject: Subject.TRANSACTION,
    });

    const denied = await restrictedAgent
      .put('/api/transactions/bulk-confirmation')
      .send({ items })
      .expect(403);

    expect(missingOf(denied.body)).toEqual([
      { action: Action.UPDATE, subject: Subject.TRANSACTION },
    ]);

    withheld.set(restrictedUuid, {
      action: Action.CREATE,
      subject: Subject.TRANSACTION,
    });

    const confirmation = await restrictedAgent
      .put('/api/transactions/bulk-confirmation')
      .send({ items })
      .expect(200);

    expect(
      (confirmation.body as { data: { failedCount: number } }).data.failedCount,
    ).toBe(1);
  });
});
