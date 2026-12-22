import { ApiProperty } from '@nestjs/swagger';
import { formatMoney } from '@shared/domain/money';
import type {
  MonthSimulation,
  SimulatedMonth,
} from '../../../application/use-cases/simulate-months.use-case';
import { SimulatedItemType } from '../../../domain/enums/simulated-item-type.enum';
import type { MonthFigures } from '../../../domain/projection/month-projection';
import type {
  RemainingInstallments,
  SimulatedMonthEntry,
} from '../../../domain/projection/simulated-entry';

export class MonthFiguresResponseDto {
  @ApiProperty({
    example: '1500.00',
    description:
      'Balance the month starts with: the actual balance in the current month, the closing of the previous month afterward.',
  })
  opening!: string;

  @ApiProperty({
    example: '5000.00',
    description: 'Planned income on active accounts.',
  })
  income!: string;

  @ApiProperty({
    example: '2400.00',
    description: 'Planned expenses on active accounts.',
  })
  expenses!: string;

  @ApiProperty({
    example: '1100.00',
    description:
      'Outstanding invoices due in the month plus the planned recurring card charges expected on them.',
  })
  creditCards!: string;

  @ApiProperty({
    example: '300.00',
    description:
      'Planned investment contributions minus planned withdrawals; negative when withdrawals are larger.',
  })
  investments!: string;

  @ApiProperty({
    example: '0.00',
    description:
      'Net planned transfers between active and inactive accounts; transfers between active accounts cancel out.',
  })
  transfers!: string;

  @ApiProperty({
    example: '1200.00',
    description:
      'What the month alone leaves: income - expenses - creditCards - investments + transfers.',
  })
  result!: string;

  @ApiProperty({
    example: '2700.00',
    description:
      'opening + result, the cumulative available balance at the end of the month.',
  })
  closing!: string;

  static fromDomain(figures: MonthFigures): MonthFiguresResponseDto {
    const dto = new MonthFiguresResponseDto();

    dto.opening = formatMoney(figures.opening);
    dto.income = formatMoney(figures.income);
    dto.expenses = formatMoney(figures.expenses);
    dto.creditCards = formatMoney(figures.creditCards);
    dto.investments = formatMoney(figures.investments);
    dto.transfers = formatMoney(figures.transfers);
    dto.result = formatMoney(figures.result);
    dto.closing = formatMoney(figures.closing);

    return dto;
  }
}

export class SimulatedInstallmentResponseDto {
  @ApiProperty({ example: 1 })
  number!: number;

  @ApiProperty({ example: 12 })
  count!: number;
}

export class SimulatedMonthEntryResponseDto {
  @ApiProperty({ enum: SimulatedItemType })
  type!: SimulatedItemType;

  @ApiProperty({ example: 'Notebook' })
  description!: string;

  @ApiProperty({
    example: '300.00',
    description: 'Total of the item in the month.',
  })
  amount!: string;

  @ApiProperty({
    example: 1,
    description: 'How many times the item happens in the month.',
  })
  occurrences!: number;

  @ApiProperty({
    type: SimulatedInstallmentResponseDto,
    nullable: true,
    description: 'Only for CARD_PURCHASE.',
  })
  installment!: SimulatedInstallmentResponseDto | null;

  static fromDomain(
    entry: SimulatedMonthEntry,
  ): SimulatedMonthEntryResponseDto {
    return Object.assign(new SimulatedMonthEntryResponseDto(), {
      ...entry,
      amount: formatMoney(entry.amount),
    });
  }
}

export class SimulatedMonthResponseDto {
  @ApiProperty({
    type: String,
    format: 'date',
    example: '2027-01-01',
    description: 'First day of the month.',
  })
  month!: string;

  @ApiProperty({
    type: MonthFiguresResponseDto,
    description: 'The month with registered records only.',
  })
  baseline!: MonthFiguresResponseDto;

  @ApiProperty({
    type: MonthFiguresResponseDto,
    description: 'The month with the simulated items added.',
  })
  simulated!: MonthFiguresResponseDto;

  @ApiProperty({
    type: [SimulatedMonthEntryResponseDto],
    description: 'Simulated items that fall in the month.',
  })
  entries!: SimulatedMonthEntryResponseDto[];

  static fromDomain(month: SimulatedMonth): SimulatedMonthResponseDto {
    const dto = new SimulatedMonthResponseDto();

    dto.month = month.month;
    dto.baseline = MonthFiguresResponseDto.fromDomain(month.baseline);
    dto.simulated = MonthFiguresResponseDto.fromDomain(month.simulated);
    dto.entries = month.entries.map((entry) =>
      SimulatedMonthEntryResponseDto.fromDomain(entry),
    );

    return dto;
  }
}

export class RemainingInstallmentsResponseDto {
  @ApiProperty({ example: 'Notebook' })
  description!: string;

  @ApiProperty({ example: 6 })
  installments!: number;

  @ApiProperty({ example: '1800.00' })
  amount!: string;

  static fromDomain(
    remaining: RemainingInstallments,
  ): RemainingInstallmentsResponseDto {
    return Object.assign(new RemainingInstallmentsResponseDto(), {
      ...remaining,
      amount: formatMoney(remaining.amount),
    });
  }
}

export class MonthSimulationResponseDto {
  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-12-22',
    description: 'Current date in America/Sao_Paulo.',
  })
  today!: string;

  @ApiProperty({
    type: [SimulatedMonthResponseDto],
    description: 'The current month and the 12 months after it.',
  })
  months!: SimulatedMonthResponseDto[];

  @ApiProperty({
    type: [RemainingInstallmentsResponseDto],
    description:
      'Installments of simulated purchases billed after the last month, by item.',
  })
  remainingInstallments!: RemainingInstallmentsResponseDto[];

  static fromDomain(simulation: MonthSimulation): MonthSimulationResponseDto {
    const dto = new MonthSimulationResponseDto();

    dto.today = simulation.today;
    dto.months = simulation.months.map((month) =>
      SimulatedMonthResponseDto.fromDomain(month),
    );
    dto.remainingInstallments = simulation.remainingInstallments.map(
      (remaining) => RemainingInstallmentsResponseDto.fromDomain(remaining),
    );

    return dto;
  }
}
