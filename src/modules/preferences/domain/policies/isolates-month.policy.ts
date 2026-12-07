import { compareMonths, monthOf, type MonthRef } from '@shared/domain/calendar';
import { AvailableBalanceMode } from '../enums/available-balance-mode.enum';

export function isolatesMonth(
  mode: AvailableBalanceMode,
  month: MonthRef,
  today: string,
): boolean {
  return (
    mode === AvailableBalanceMode.MONTHLY &&
    compareMonths(month, monthOf(today)) > 0
  );
}
