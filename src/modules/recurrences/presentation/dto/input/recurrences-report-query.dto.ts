import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ReportQueryDto } from '@shared/presentation/dto';
import { RecurrenceState } from '../../../domain/enums/recurrence-state.enum';
import { RecurrenceType } from '../../../domain/enums/recurrence-type.enum';

export class RecurrencesReportQueryDto extends ReportQueryDto {
  @ApiPropertyOptional({
    enum: RecurrenceType,
    description: 'Only recurrences of this type.',
  })
  @IsOptional()
  @IsEnum(RecurrenceType, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  type?: RecurrenceType;

  @ApiPropertyOptional({
    enum: RecurrenceState,
    description:
      'Only recurrences in this state; ENDED also matches recurrences whose end date has passed.',
  })
  @IsOptional()
  @IsEnum(RecurrenceState, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  state?: RecurrenceState;
}
