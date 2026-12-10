import type { Report, ReportGeneratorPort } from '@shared/application/ports';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { RoleEnum, type RoleEntity } from '@modules/authorization';
import { buildUser } from '@test/support/builders/user.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import type { UserEntity } from '../../../domain/entities/user.entity';
import { UsersReportEmptyError } from '../../../domain/errors/users-report-empty.error';
import { UsersReportTooLargeError } from '../../../domain/errors/users-report-too-large.error';
import type { UserRepository } from '../../../domain/repositories/user.repository';
import {
  GenerateUsersReportUseCase,
  type GenerateUsersReportInput,
} from '../generate-users-report.use-case';

const pdf = Buffer.from('%PDF-');

function setup(users: UserEntity[]) {
  const findAllForReport = jest.fn().mockResolvedValue(users);
  const generate = jest.fn<Promise<Buffer>, [Report]>().mockResolvedValue(pdf);

  const useCase = new GenerateUsersReportUseCase(
    mockOf<UserRepository>({ findAllForReport }),
    mockOf<ReportGeneratorPort>({ generate }),
  );

  const execute = (overrides: Partial<GenerateUsersReportInput> = {}) =>
    useCase.execute({
      timeZone: 'America/Sao_Paulo',
      issuedBy: 'Admin',
      translate: (key) => `t:${key}`,
      ...overrides,
    });

  return { execute, findAllForReport, generate };
}

describe('GenerateUsersReportUseCase', () => {
  it('reports every active user, reading one row past the limit, without filters', async () => {
    const { execute, findAllForReport, generate } = setup([buildUser()]);

    await expect(execute()).resolves.toBe(pdf);

    expect(findAllForReport).toHaveBeenCalledWith(
      {
        uuids: undefined,
        status: RecordStatus.ACTIVE,
        createdFrom: undefined,
        createdBefore: undefined,
      },
      2001,
    );
    expect(generate.mock.calls[0][0].subtitle).toBeUndefined();
  });

  it('turns the period into instants of the requested time zone, both days included', async () => {
    const { execute, findAllForReport, generate } = setup([buildUser()]);

    await execute({
      createdPeriod: { from: '2026-11-01', to: '2026-11-30' },
      userUuids: ['uuid-1'],
      includeInactive: true,
    });

    expect(findAllForReport).toHaveBeenCalledWith(
      {
        uuids: ['uuid-1'],
        status: undefined,
        createdFrom: new Date('2026-11-01T03:00:00Z'),
        createdBefore: new Date('2026-12-01T03:00:00Z'),
      },
      2001,
    );
    expect(generate.mock.calls[0][0].subtitle).toEqual({
      label: 't:users.report.created_period',
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  it('prints translated labels and passes dates through for the report to format', async () => {
    const user = buildUser({
      roles: [
        { name: RoleEnum.USER } as RoleEntity,
        { name: RoleEnum.ADMIN } as RoleEntity,
      ],
      status: RecordStatus.INACTIVE,
    });

    const { execute, generate } = setup([user]);

    await execute();

    const report = generate.mock.calls[0][0];

    expect(report.title).toBe('t:users.report.title');
    const dateWidth = { LANDSCAPE: 88, PORTRAIT: 81 };

    expect(report.columns).toEqual([
      { heading: 't:users.report.name', width: '*' },
      { heading: 't:users.report.email', width: '*' },
      {
        heading: 't:users.report.roles',
        width: { LANDSCAPE: 125, PORTRAIT: 60 },
      },
      {
        heading: 't:users.report.status',
        width: { LANDSCAPE: 50, PORTRAIT: 37 },
      },
      { heading: 't:users.report.created_at', width: dateWidth },
      { heading: 't:users.report.updated_at', width: dateWidth },
    ]);
    expect(report.rows).toEqual([
      [
        'Jane Doe',
        'jane@example.com',
        't:authorization.role_label.admin, t:authorization.role_label.user',
        't:enums.record_status.inactive',
        user.createdAt,
        user.updatedAt,
      ],
    ]);
    expect(report.issue).toMatchObject({
      issuedBy: 'Admin',
      timeZone: 'America/Sao_Paulo',
    });
  });

  it('passes the requested orientation to the report', async () => {
    const { execute, generate } = setup([buildUser()]);

    await execute({ orientation: 'PORTRAIT' });

    expect(generate.mock.calls[0][0].orientation).toBe('PORTRAIT');
  });

  it('orders by name, ignoring accents and case, and breaks ties by id', async () => {
    const users = [
      buildUser({ id: 4, name: 'João', email: '4' }),
      buildUser({ id: 3, name: 'hugo', email: '3' }),
      buildUser({ id: 2, name: 'Íris', email: '2' }),
      buildUser({ id: 9, name: 'Ana', email: '9' }),
      buildUser({ id: 1, name: 'Ana', email: '1' }),
    ];

    const { execute, generate } = setup(users);

    await execute();

    expect(generate.mock.calls[0][0].rows.map(([, email]) => email)).toEqual([
      '1',
      '9',
      '3',
      '2',
      '4',
    ]);
  });

  it('rejects an empty result without generating a PDF', async () => {
    const { execute, generate } = setup([]);

    await expect(execute()).rejects.toBeInstanceOf(UsersReportEmptyError);
    expect(generate).not.toHaveBeenCalled();
  });

  it('accepts exactly 2,000 users and rejects one more without generating a PDF', async () => {
    const users = Array.from({ length: 2001 }, (_, id) => buildUser({ id }));
    const atLimit = setup(users.slice(1));
    const overLimit = setup(users);

    await expect(atLimit.execute()).resolves.toBe(pdf);
    await expect(overLimit.execute()).rejects.toEqual(
      new UsersReportTooLargeError(2000),
    );
    expect(overLimit.generate).not.toHaveBeenCalled();
  });
});
