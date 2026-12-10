import {
  ReportPeriodQueryDto,
  UuidFilterField,
} from '@shared/presentation/dto';

export class CreditCardPurchasesReportQueryDto extends ReportPeriodQueryDto {
  @UuidFilterField(
    'Purchases made with this card; an unknown card matches nothing.',
  )
  cardUuid?: string;

  @UuidFilterField(
    'Purchases in this category; an unknown category matches nothing.',
  )
  categoryUuid?: string;
}
