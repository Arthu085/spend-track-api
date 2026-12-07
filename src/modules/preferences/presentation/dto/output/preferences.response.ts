import { ApiProperty } from '@nestjs/swagger';
import { translateOrFallback } from '@shared/presentation/http';
import { AvailableBalanceMode } from '../../../domain/enums/available-balance-mode.enum';
import { DashboardCard } from '../../../domain/enums/dashboard-card.enum';
import { DefaultMonth } from '../../../domain/enums/default-month.enum';
import { SpendingPerspective } from '../../../domain/enums/spending-perspective.enum';
import type { UserPreferences } from '../../../domain/policies/resolve-user-preferences.policy';

export class PreferencesResponseDto {
  @ApiProperty({ enum: SpendingPerspective })
  spendingPerspective!: SpendingPerspective;

  @ApiProperty()
  spendingPerspectiveLabel!: string;

  @ApiProperty({ enum: DefaultMonth })
  defaultMonth!: DefaultMonth;

  @ApiProperty()
  defaultMonthLabel!: string;

  @ApiProperty({
    enum: AvailableBalanceMode,
    description:
      'CUMULATIVE carries into a future month what earlier months leave; MONTHLY gives a future month only its own figures.',
  })
  availableBalanceMode!: AvailableBalanceMode;

  @ApiProperty()
  availableBalanceModeLabel!: string;

  @ApiProperty({
    enum: DashboardCard,
    isArray: true,
    description:
      'Dashboard cards that start collapsed, showing only their title, in enum order. Empty while every card starts visible.',
  })
  collapsedDashboardCards!: DashboardCard[];

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Null while the user still has the default preferences.',
  })
  updatedAt!: Date | null;

  static fromDomain(
    preferences: UserPreferences,
    translate: (key: string) => string,
  ): PreferencesResponseDto {
    const dto = new PreferencesResponseDto();

    dto.spendingPerspective = preferences.spendingPerspective;
    dto.spendingPerspectiveLabel = spendingPerspectiveLabel(
      preferences.spendingPerspective,
      translate,
    );
    dto.defaultMonth = preferences.defaultMonth;
    dto.defaultMonthLabel = translateOrFallback(
      translate,
      `preferences.default_month.${preferences.defaultMonth.toLowerCase()}`,
      preferences.defaultMonth,
    );
    dto.availableBalanceMode = preferences.availableBalanceMode;
    dto.availableBalanceModeLabel = translateOrFallback(
      translate,
      `preferences.available_balance_mode.${preferences.availableBalanceMode.toLowerCase()}`,
      preferences.availableBalanceMode,
    );
    dto.collapsedDashboardCards = preferences.collapsedDashboardCards;
    dto.updatedAt = preferences.updatedAt;

    return dto;
  }
}

export function spendingPerspectiveLabel(
  perspective: SpendingPerspective,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `preferences.spending_perspective.${perspective.toLowerCase()}`,
    perspective,
  );
}
