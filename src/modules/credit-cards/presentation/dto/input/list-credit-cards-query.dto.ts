import { FINANCE_NAME_MAX_LENGTH } from '@shared/domain/constraints';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import {
  PaginationQueryDto,
  SortByField,
  SortOrderField,
  StatusFilterField,
  TextFilterField,
} from '@shared/presentation/dto';
import {
  CREDIT_CARD_SORT_FIELDS,
  type CreditCardListSort,
} from '../../../domain/repositories/credit-card-list-sort';

export class ListCreditCardsQueryDto extends PaginationQueryDto {
  @SortByField(CREDIT_CARD_SORT_FIELDS)
  sortBy?: CreditCardListSort['sortBy'];

  @SortOrderField()
  sortOrder?: CreditCardListSort['sortOrder'];

  @TextFilterField({ maxLength: FINANCE_NAME_MAX_LENGTH })
  name?: string;

  @StatusFilterField()
  status?: RecordStatus;
}
