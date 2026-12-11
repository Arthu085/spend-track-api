import 'reflect-metadata';
import { StreamableFile } from '@nestjs/common';
import { Action } from '@shared/domain/enums/action.enum';
import { Subject } from '@shared/domain/authorization/subject';
import type { Translate } from '@shared/presentation/decorators';
import type { AuthenticatedUser } from '@shared/presentation/http';
import {
  ABILITY_METADATA_KEY,
  AUDIT_METADATA_KEY,
} from '@shared/presentation/metadata';
import { mockOf } from '@test/support/mocks/mock-of';
import type { GenerateUsersReportUseCase } from '../../../application/use-cases/generate-users-report.use-case';
import { UsersReportsController } from '../users-reports.controller';

const translate: Translate = (key) => key;
const actor = { name: 'Admin' } as AuthenticatedUser;

describe('UsersReportsController', () => {
  const execute = jest.fn().mockResolvedValue(Buffer.from('%PDF-'));

  const controller = new UsersReportsController(
    mockOf<GenerateUsersReportUseCase>({ execute }),
  );

  it('returns the PDF as an inline file issued by the actor', async () => {
    const file = await controller.list({ timeZone: 'UTC' }, actor, translate);

    expect(file).toBeInstanceOf(StreamableFile);
    expect(file.getHeaders()).toEqual({
      type: 'application/pdf',
      disposition: 'inline; filename="users-report.pdf"',
      length: 5,
    });
    expect(execute).toHaveBeenLastCalledWith({
      createdPeriod: undefined,
      userUuids: undefined,
      includeInactive: undefined,
      timeZone: 'UTC',
      issuedBy: 'Admin',
      translate,
    });
  });

  it('forwards the filters', async () => {
    await controller.list(
      {
        createdFrom: '2026-11-01',
        createdTo: '2026-11-30',
        userUuids: ['uuid-1'],
        includeInactive: true,
        timeZone: 'UTC',
      },
      actor,
      translate,
    );

    expect(execute).toHaveBeenLastCalledWith(
      expect.objectContaining({
        createdPeriod: { from: '2026-11-01', to: '2026-11-30' },
        userUuids: ['uuid-1'],
        includeInactive: true,
      }),
    );
  });

  it('requires READ on USER and is audited', () => {
    const { list } = UsersReportsController.prototype as unknown as Record<
      string,
      object
    >;

    expect(Reflect.getMetadata(ABILITY_METADATA_KEY, list)).toEqual([
      { action: Action.READ, subject: Subject.USER },
    ]);
    expect(Reflect.getMetadata(AUDIT_METADATA_KEY, list)).toBe('User.report');
  });
});
