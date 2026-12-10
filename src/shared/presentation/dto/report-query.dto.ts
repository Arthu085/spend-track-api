import { ValidateIf } from 'class-validator';
import type { ReportOrientation } from '@shared/application/ports';
import {
  DateOnlyField,
  NotBefore,
  ReportOrientationField,
  TimeZoneField,
} from './fields';

const hasPeriod = (query: ReportPeriodQueryDto) =>
  query.from !== undefined || query.to !== undefined;

export class ReportQueryDto {
  @ReportOrientationField()
  orientation?: ReportOrientation;

  @TimeZoneField()
  timeZone!: string;
}

export class ReportPeriodQueryDto extends ReportQueryDto {
  @ValidateIf(hasPeriod)
  @DateOnlyField({
    example: '2026-11-01',
    required: false,
    description: 'First day of the period, included. Requires `to`.',
  })
  from?: string;

  @ValidateIf(hasPeriod)
  @DateOnlyField({
    example: '2026-11-30',
    required: false,
    description:
      'Last day of the period, included. Requires `from` and must not be before it.',
  })
  @NotBefore('from')
  to?: string;
}
