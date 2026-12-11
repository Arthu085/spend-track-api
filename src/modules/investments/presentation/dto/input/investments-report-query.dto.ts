import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { BooleanFilterField, ReportQueryDto } from '@shared/presentation/dto';
import { InvestmentType } from '../../../domain/enums/investment-type.enum';

export class InvestmentsReportQueryDto extends ReportQueryDto {
  @ApiPropertyOptional({
    enum: InvestmentType,
    description: 'Only investments of this type.',
  })
  @IsOptional()
  @IsEnum(InvestmentType, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  type?: InvestmentType;

  @BooleanFilterField(
    'Include inactive investments along with the active ones.',
  )
  includeInactive?: boolean;
}
