import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsEnum,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { MAX_INSTALLMENTS } from '@modules/credit-cards/presentation';
import { RecurrenceFrequency } from '@modules/recurrences';
import {
  AllowedOnlyWhen,
  TransactionAmountField,
  TransactionDescriptionField,
  isPresent,
} from '@modules/transactions/presentation';
import { parseMoney } from '@shared/domain/money';
import { DateOnlyField, NotBefore } from '@shared/presentation/dto';
import type { SimulatedItem } from '../../../application/services/simulated-entries';
import { SimulatedItemType } from '../../../domain/enums/simulated-item-type.enum';

export const SIMULATION_MAX_ITEMS = 10;

const isPurchase = (item: SimulatedItemDto): boolean =>
  item.type === SimulatedItemType.CARD_PURCHASE;

const repeats = (item: SimulatedItemDto): boolean =>
  item.frequency !== undefined && item.frequency !== null;

export class SimulatedItemDto {
  @ApiProperty({
    enum: SimulatedItemType,
    description:
      'CARD_PURCHASE is split into installments on a card; the others happen once or repeat by frequency.',
  })
  @IsEnum(SimulatedItemType, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  type!: SimulatedItemType;

  @TransactionDescriptionField()
  description!: string;

  @TransactionAmountField()
  amount!: string;

  @DateOnlyField({
    example: '2027-01-15',
    description:
      'Purchase date, single date, or first occurrence; not before the current month.',
  })
  startDate!: string;

  @ApiPropertyOptional({
    enum: RecurrenceFrequency,
    nullable: true,
    description:
      'Repeats like a recurrence with this frequency; omit it for a single occurrence. Not allowed for CARD_PURCHASE.',
  })
  @ValidateIf(isPresent)
  @IsEnum(RecurrenceFrequency, {
    message: i18nValidationMessage('validation.IS_ENUM'),
  })
  @AllowedOnlyWhen((item: SimulatedItemDto) => !isPurchase(item))
  frequency?: RecurrenceFrequency | null;

  @ValidateIf(isPresent)
  @DateOnlyField({
    example: '2027-12-15',
    required: false,
    description: 'Last possible occurrence; only with frequency.',
  })
  @NotBefore('startDate')
  @AllowedOnlyWhen(repeats)
  endDate?: string | null;

  @ApiPropertyOptional({
    description:
      'An active card of yours; required for CARD_PURCHASE, optional for EXPENSE, not allowed otherwise.',
  })
  @ValidateIf(
    (item: SimulatedItemDto, value) =>
      isPurchase(item) || isPresent(item, value),
  )
  @IsDefined({ message: i18nValidationMessage('validation.REQUIRED') })
  @IsUUID(undefined, { message: i18nValidationMessage('validation.IS_UUID') })
  @AllowedOnlyWhen(
    (item: SimulatedItemDto) =>
      isPurchase(item) || item.type === SimulatedItemType.EXPENSE,
  )
  creditCardUuid?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_INSTALLMENTS,
    default: 1,
    description:
      'Monthly installments that add up to amount; only for CARD_PURCHASE.',
  })
  @ValidateIf(isPresent)
  @IsInt({ message: i18nValidationMessage('validation.IS_INT') })
  @Min(1, { message: i18nValidationMessage('validation.MIN') })
  @Max(MAX_INSTALLMENTS, { message: i18nValidationMessage('validation.MAX') })
  @AllowedOnlyWhen(isPurchase)
  installmentCount?: number | null;

  toItem(): SimulatedItem {
    return {
      type: this.type,
      description: this.description,
      amount: parseMoney(this.amount),
      startDate: this.startDate,
      endDate: this.endDate ?? null,
      frequency: this.frequency ?? null,
      creditCardUuid: this.creditCardUuid ?? null,
      installmentCount: this.installmentCount ?? 1,
    };
  }
}

export class SimulateMonthsDto {
  @ApiProperty({
    type: [SimulatedItemDto],
    maxItems: SIMULATION_MAX_ITEMS,
    description:
      'Items to add on top of what is already registered; an empty list returns the registered months alone.',
  })
  @IsArray({ message: i18nValidationMessage('validation.IS_ARRAY') })
  @ArrayMaxSize(SIMULATION_MAX_ITEMS, {
    message: i18nValidationMessage('validation.ARRAY_MAX_SIZE'),
  })
  @ValidateNested({ each: true })
  @Type(() => SimulatedItemDto)
  items!: SimulatedItemDto[];
}
