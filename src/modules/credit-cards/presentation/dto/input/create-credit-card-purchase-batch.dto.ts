import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { CreateCreditCardPurchaseDto } from './create-credit-card-purchase.dto';

export const PURCHASE_BATCH_MAX_ITEMS = 100;

export class CreateCreditCardPurchaseBatchDto {
  @ApiProperty({
    type: [CreateCreditCardPurchaseDto],
    minItems: 1,
    maxItems: PURCHASE_BATCH_MAX_ITEMS,
    description:
      'Purchases to record together, each with the rules of POST /credit-card-purchases; split larger imports into several requests.',
  })
  @IsArray({ message: i18nValidationMessage('validation.IS_ARRAY') })
  @ArrayNotEmpty({
    message: i18nValidationMessage('validation.ARRAY_NOT_EMPTY'),
  })
  @ArrayMaxSize(PURCHASE_BATCH_MAX_ITEMS, {
    message: i18nValidationMessage('validation.ARRAY_MAX_SIZE'),
  })
  @ValidateNested({ each: true })
  @Type(() => CreateCreditCardPurchaseDto)
  purchases!: CreateCreditCardPurchaseDto[];
}
