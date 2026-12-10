import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  ReportPeriodQueryDto,
  UuidFilterField,
} from '@shared/presentation/dto';
import { TransactionState } from '../../../domain/enums/transaction-state.enum';
import { TransactionType } from '../../../domain/enums/transaction-type.enum';

export class TransactionsReportQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    enum: TransactionType,
    description: 'Only transactions of this type.',
  })
  @IsOptional()
  @IsEnum(TransactionType, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  type?: TransactionType;

  @ApiPropertyOptional({
    enum: TransactionState,
    description:
      'Only transactions in this state; every state is included by default.',
  })
  @IsOptional()
  @IsEnum(TransactionState, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  state?: TransactionState;

  @UuidFilterField(
    'Transactions whose source or destination is this account; an unknown account matches nothing.',
  )
  accountUuid?: string;

  @UuidFilterField(
    'Transactions in this category; an unknown category matches nothing.',
  )
  categoryUuid?: string;
}
