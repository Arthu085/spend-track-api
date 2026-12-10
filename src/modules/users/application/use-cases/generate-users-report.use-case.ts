import { Inject, Injectable } from '@nestjs/common';
import { translateOrFallback } from '@shared/application/i18n';
import {
  REPORT_GENERATOR,
  type ReportCell,
  type ReportColumn,
  type ReportGeneratorPort,
  type ReportOrientation,
  type ReportTranslate,
} from '@shared/application/ports';
import { startOfDayInTimeZone } from '@shared/application/time';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import type { UserEntity } from '../../domain/entities/user.entity';
import { UsersReportEmptyError } from '../../domain/errors/users-report-empty.error';
import { UsersReportTooLargeError } from '../../domain/errors/users-report-too-large.error';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository';

export const USERS_REPORT_MAX_ROWS = 2_000;

export interface UsersReportPeriod {
  from: string;
  to: string;
}

export interface GenerateUsersReportInput {
  createdPeriod?: UsersReportPeriod;
  userUuids?: string[];
  includeInactive?: boolean;
  orientation?: ReportOrientation;
  timeZone: string;
  issuedBy: string;
  translate: ReportTranslate;
}

// PostgreSQL's order depends on the database collation, and the Alpine image
// sorts accented letters after "z".
const collator = new Intl.Collator('und');

const compareText = (a: string, b: string) => collator.compare(a, b);

@Injectable()
export class GenerateUsersReportUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPORT_GENERATOR)
    private readonly reportGenerator: ReportGeneratorPort,
  ) {}

  async execute(input: GenerateUsersReportInput): Promise<Buffer> {
    const { createdPeriod, orientation, timeZone, issuedBy, translate } = input;
    const users = await this.findUsers(input);

    return this.reportGenerator.generate({
      title: translate('users.report.title'),
      subtitle: createdPeriod && {
        label: translate('users.report.created_period'),
        ...createdPeriod,
      },
      orientation,
      columns: buildColumns(translate),
      rows: users.map((user) => buildRow(user, translate)),
      issue: { issuedBy, issuedAt: new Date(), timeZone, translate },
    });
  }

  private async findUsers({
    createdPeriod,
    userUuids,
    includeInactive,
    timeZone,
  }: GenerateUsersReportInput): Promise<UserEntity[]> {
    const users = await this.userRepository.findAllForReport(
      {
        uuids: userUuids,
        status: includeInactive ? undefined : RecordStatus.ACTIVE,
        createdFrom:
          createdPeriod && startOfDayInTimeZone(createdPeriod.from, timeZone),
        createdBefore:
          createdPeriod && startOfDayInTimeZone(createdPeriod.to, timeZone, 1),
      },
      USERS_REPORT_MAX_ROWS + 1,
    );

    if (users.length === 0) {
      throw new UsersReportEmptyError();
    }

    if (users.length > USERS_REPORT_MAX_ROWS) {
      throw new UsersReportTooLargeError(USERS_REPORT_MAX_ROWS);
    }

    return users.sort((a, b) => compareText(a.name, b.name) || a.id - b.id);
  }
}

function buildColumns(translate: ReportTranslate): ReportColumn[] {
  const dateWidth = { LANDSCAPE: 88, PORTRAIT: 81 };

  return [
    { heading: translate('users.report.name'), width: '*' },
    { heading: translate('users.report.email'), width: '*' },
    {
      heading: translate('users.report.roles'),
      width: { LANDSCAPE: 125, PORTRAIT: 60 },
    },
    {
      heading: translate('users.report.status'),
      width: { LANDSCAPE: 50, PORTRAIT: 37 },
    },
    { heading: translate('users.report.created_at'), width: dateWidth },
    { heading: translate('users.report.updated_at'), width: dateWidth },
  ];
}

function buildRow(user: UserEntity, translate: ReportTranslate): ReportCell[] {
  const roleLabels = user.roles.map(({ name }) =>
    translateOrFallback(
      translate,
      `authorization.role_label.${name.toLowerCase()}`,
      name,
    ),
  );

  const statusLabel = translateOrFallback(
    translate,
    `enums.record_status.${user.status.toLowerCase()}`,
    user.status,
  );

  return [
    user.name,
    user.email,
    roleLabels.sort(compareText).join(', '),
    statusLabel,
    user.createdAt,
    user.updatedAt,
  ];
}
