import { BooleanFilterField, ReportQueryDto } from '@shared/presentation/dto';

export class CreditCardsReportQueryDto extends ReportQueryDto {
  @BooleanFilterField('Include inactive cards along with the active ones.')
  includeInactive?: boolean;
}
