import { ValidateIf } from 'class-validator';
import { isProvided } from '@modules/transactions/presentation';
import {
  DateOnlyField,
  PaginationQueryDto,
  SortByField,
  SortOrderField,
  TextFilterField,
  UuidFilterField,
} from '@shared/presentation/dto';
import {
  CREDIT_CARD_PURCHASE_SORT_FIELDS,
  type CreditCardPurchaseListSort,
} from '../../../domain/repositories/credit-card-purchase-list-sort';

export class ListCreditCardPurchasesQueryDto extends PaginationQueryDto {
  @SortByField(CREDIT_CARD_PURCHASE_SORT_FIELDS)
  sortBy?: CreditCardPurchaseListSort['sortBy'];

  @SortOrderField()
  sortOrder?: CreditCardPurchaseListSort['sortOrder'];

  @UuidFilterField(
    'Purchases made with this card; an unknown card matches nothing.',
  )
  cardUuid?: string;

  @UuidFilterField(
    'Purchases in this category; an unknown category matches nothing.',
  )
  categoryUuid?: string;

  @ValidateIf(isProvided)
  @DateOnlyField({ example: '2026-10-01', required: false })
  from?: string;

  @ValidateIf(isProvided)
  @DateOnlyField({ example: '2026-10-31', required: false })
  to?: string;

  @TextFilterField({ maxLength: 150 })
  description?: string;
}
