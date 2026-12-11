import { translateOrFallback } from '@shared/application/i18n';
import type { InvestmentType } from '../../domain/enums/investment-type.enum';

export function investmentTypeLabel(
  type: InvestmentType,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `investments.type.${type.toLowerCase()}`,
    type,
  );
}
