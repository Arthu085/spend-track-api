import { Inject, Injectable } from '@nestjs/common';
import {
  ACCOUNT_LEDGERS,
  ACCOUNT_REPOSITORY,
  withCurrentBalances,
  type AccountEntity,
  type AccountLedger,
  type AccountRepository,
} from '@modules/accounts';
import {
  CreditCardStatements,
  statementsDueInMonth,
  type InvoiceStatement,
} from '@modules/credit-cards';
import {
  INVESTMENT_MOVEMENT_REPOSITORY,
  type InvestmentMovementRepository,
} from '@modules/investments';
import {
  GENERATION_HORIZON_MONTHS,
  RECURRENCE_CARD_CHARGE_REPOSITORY,
  type RecurrenceCardChargeRepository,
} from '@modules/recurrences';
import {
  TRANSACTION_REPOSITORY,
  TransactionState,
  type TransactionRepository,
} from '@modules/transactions';
import {
  financeToday,
  firstDayOf,
  lastDayOf,
  monthOf,
  shiftMonth,
} from '@shared/domain/calendar';
import { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { sumMoney } from '@shared/domain/money';
import { SimulatedItemBeforeCurrentMonthError } from '../../domain/errors/simulated-item-before-current-month.error';
import {
  addFlows,
  monthlyChanges,
  projectMonths,
  transactionFlowsByMonth,
  type MonthFigures,
  type MonthFlows,
} from '../../domain/projection/month-projection';
import {
  entriesOfMonth,
  flowOf,
  installmentsAfter,
  type RemainingInstallments,
  type SimulatedEntry,
  type SimulatedMonthEntry,
} from '../../domain/projection/simulated-entry';
import {
  SimulatedEntries,
  type SimulatedItem,
} from '../services/simulated-entries';

export interface SimulateMonthsInput {
  ownerId: number;
  items: readonly SimulatedItem[];
}

export interface SimulatedMonth {
  month: string;
  baseline: MonthFigures;
  simulated: MonthFigures;
  entries: SimulatedMonthEntry[];
}

export interface MonthSimulation {
  today: string;
  months: SimulatedMonth[];
  remainingInstallments: RemainingInstallments[];
}

function monthsFrom(today: string): string[] {
  return Array.from({ length: GENERATION_HORIZON_MONTHS + 1 }, (_, offset) =>
    firstDayOf(shiftMonth(monthOf(today), offset)),
  );
}

function invoiceFlows(
  statements: readonly InvoiceStatement[],
  months: readonly string[],
): number[] {
  return monthlyChanges(
    months.map((month) =>
      sumMoney(
        statementsDueInMonth(statements, month).map(
          ({ outstanding }) => outstanding,
        ),
      ),
    ),
  );
}

@Injectable()
export class SimulateMonthsUseCase {
  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepository: AccountRepository,
    @Inject(ACCOUNT_LEDGERS)
    private readonly accountLedger: AccountLedger,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepository: TransactionRepository,
    @Inject(INVESTMENT_MOVEMENT_REPOSITORY)
    private readonly movementRepository: InvestmentMovementRepository,
    @Inject(RECURRENCE_CARD_CHARGE_REPOSITORY)
    private readonly cardChargeRepository: RecurrenceCardChargeRepository,
    private readonly creditCardStatements: CreditCardStatements,
    private readonly simulatedEntries: SimulatedEntries,
  ) {}

  async execute({
    ownerId,
    items,
  }: SimulateMonthsInput): Promise<MonthSimulation> {
    const today = financeToday();
    const months = monthsFrom(today);
    const lastMonth = months[months.length - 1];
    const until = lastDayOf(monthOf(lastMonth));

    if (items.some(({ startDate }) => startDate < months[0])) {
      throw new SimulatedItemBeforeCurrentMonthError();
    }

    const entries = await this.simulatedEntries.of(ownerId, items, until);

    const accounts = await withCurrentBalances(
      this.accountLedger,
      ownerId,
      await this.accountRepository.findAllByOwner(ownerId, {
        status: RecordStatus.ACTIVE,
      }),
    );

    const planned = await this.plannedFlows(ownerId, accounts, months, until);

    const statements = await this.creditCardStatements.forOwner(ownerId);

    const openingBalance = sumMoney(
      accounts.map((account) => account.currentBalance),
    );

    const project = (flows: readonly MonthFlows[], invoices: number[]) =>
      projectMonths(
        openingBalance,
        flows.map((month, index) =>
          addFlows(month, { creditCards: invoices[index] }),
        ),
      );

    const baseline = project(planned, invoiceFlows(statements, months));

    const simulated = project(
      planned.map((flows, index) =>
        entries
          .filter(
            ({ month, installment }) =>
              month === months[index] && installment === null,
          )
          .reduce((total, entry) => addFlows(total, flowOf(entry)), flows),
      ),
      invoiceFlows(
        await this.statementsWith(ownerId, entries, statements),
        months,
      ),
    );

    return {
      today,
      months: months.map((month, index) => ({
        month,
        baseline: baseline[index],
        simulated: simulated[index],
        entries: entriesOfMonth(entries, month),
      })),
      remainingInstallments: installmentsAfter(entries, lastMonth),
    };
  }

  private async plannedFlows(
    ownerId: number,
    accounts: readonly AccountEntity[],
    months: readonly string[],
    until: string,
  ): Promise<MonthFlows[]> {
    const accountIds = accounts.map((account) => account.id);

    const transactions = await this.transactionRepository.findAllPlannedUntil(
      ownerId,
      until,
    );

    const movements: number[] = [];
    const charges: number[] = [];

    for (const month of months) {
      const changes = await this.movementRepository.sumAccountChanges(
        ownerId,
        accountIds,
        { state: TransactionState.PLANNED, until: lastDayOf(monthOf(month)) },
      );

      const due = await this.cardChargeRepository.findPlannedDueThrough(
        ownerId,
        month,
        1,
      );

      movements.push(sumMoney([...changes.values()]));
      charges.push(due.total);
    }

    const movementFlows = monthlyChanges(movements);
    const chargeFlows = monthlyChanges(charges);

    return transactionFlowsByMonth(
      transactions,
      new Set(accountIds),
      months,
    ).map((flows, index) =>
      addFlows(flows, {
        investments: -movementFlows[index],
        creditCards: chargeFlows[index],
      }),
    );
  }

  private async statementsWith(
    ownerId: number,
    entries: readonly SimulatedEntry[],
    statements: InvoiceStatement[],
  ): Promise<InvoiceStatement[]> {
    const charges = entries.flatMap(({ card, installment, month, amount }) =>
      card !== null && installment !== null
        ? [{ card, referenceMonth: month, amount }]
        : [],
    );

    return charges.length === 0
      ? statements
      : this.creditCardStatements.forOwnerWithCharges(ownerId, charges);
  }
}
