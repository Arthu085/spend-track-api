import {
  PaginationQueryDto,
  SortByField,
  SortOrderField,
} from '@shared/presentation/dto';
import {
  INVESTMENT_MOVEMENT_SORT_FIELDS,
  type InvestmentMovementListSort,
} from '../../../domain/repositories/investment-movement-list-sort';

export class ListInvestmentMovementsQueryDto extends PaginationQueryDto {
  @SortByField(INVESTMENT_MOVEMENT_SORT_FIELDS)
  sortBy?: InvestmentMovementListSort['sortBy'];

  @SortOrderField()
  sortOrder?: InvestmentMovementListSort['sortOrder'];
}
