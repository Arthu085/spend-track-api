import { ValidateIf } from 'class-validator';
import type { ReportOrientation } from '@shared/application/ports';
import {
  BooleanFilterField,
  DateOnlyField,
  NotBefore,
  ReportOrientationField,
  TimeZoneField,
  UuidListFilterField,
} from '@shared/presentation/dto';

export const USERS_REPORT_MAX_USER_UUIDS = 100;

const hasPeriod = (query: UsersReportQueryDto) =>
  query.createdFrom !== undefined || query.createdTo !== undefined;

export class UsersReportQueryDto {
  @ValidateIf(hasPeriod)
  @DateOnlyField({
    example: '2026-11-01',
    required: false,
    description:
      'First day of the creation period, included. Requires `createdTo`.',
  })
  createdFrom?: string;

  @ValidateIf(hasPeriod)
  @DateOnlyField({
    example: '2026-11-30',
    required: false,
    description:
      'Last day of the creation period, included. Requires `createdFrom` and must not be before it.',
  })
  @NotBefore('createdFrom')
  createdTo?: string;

  @UuidListFilterField({
    maxSize: USERS_REPORT_MAX_USER_UUIDS,
    description:
      'Only these users. Repeat the parameter for each uuid: `userUuids=a&userUuids=b`.',
  })
  userUuids?: string[];

  @BooleanFilterField('Include inactive users along with the active ones.')
  includeInactive?: boolean;

  @ReportOrientationField()
  orientation?: ReportOrientation;

  @TimeZoneField()
  timeZone!: string;
}
