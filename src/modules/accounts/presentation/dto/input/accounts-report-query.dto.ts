import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { BooleanFilterField, ReportQueryDto } from '@shared/presentation/dto';
import { AccountType } from '../../../domain/enums/account-type.enum';

export class AccountsReportQueryDto extends ReportQueryDto {
  @ApiPropertyOptional({
    enum: AccountType,
    description: 'Only accounts of this type.',
  })
  @IsOptional()
  @IsEnum(AccountType, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  type?: AccountType;

  @BooleanFilterField('Include inactive accounts along with the active ones.')
  includeInactive?: boolean;
}
