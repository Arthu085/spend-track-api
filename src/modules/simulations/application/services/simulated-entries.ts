import { Inject, Injectable } from '@nestjs/common';
import {
  CREDIT_CARD_REPOSITORY,
  CreditCardInstallmentsExceedAmountError,
  CreditCardInvoiceAssigner,
  InactiveCreditCardError,
  findOwnedCreditCard,
  splitInstallments,
  type CreditCardEntity,
  type CreditCardRepository,
} from '@modules/credit-cards';
import { scheduleDates, type RecurrenceFrequency } from '@modules/recurrences';
import { addMonthsToDate, firstDayOf, monthOf } from '@shared/domain/calendar';
import { assertRecordActive } from '@shared/domain/policies';
import { SimulatedItemType } from '../../domain/enums/simulated-item-type.enum';
import type { SimulatedEntry } from '../../domain/projection/simulated-entry';

export interface SimulatedItem {
  type: SimulatedItemType;
  description: string;
  amount: number;
  startDate: string;
  endDate: string | null;
  frequency: RecurrenceFrequency | null;
  creditCardUuid: string | null;
  installmentCount: number;
}

@Injectable()
export class SimulatedEntries {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepository: CreditCardRepository,
    private readonly invoiceAssigner: CreditCardInvoiceAssigner,
  ) {}

  async of(
    ownerId: number,
    items: readonly SimulatedItem[],
    until: string,
  ): Promise<SimulatedEntry[]> {
    const entries: SimulatedEntry[] = [];

    for (const [index, item] of items.entries()) {
      const card =
        item.creditCardUuid === null
          ? null
          : await this.activeCard(item.creditCardUuid, ownerId);

      entries.push(
        ...(item.type === SimulatedItemType.CARD_PURCHASE && card
          ? await this.installments(index, item, card)
          : await this.occurrences(index, item, card, until)),
      );
    }

    return entries;
  }

  private async activeCard(
    uuid: string,
    ownerId: number,
  ): Promise<CreditCardEntity> {
    const card = await findOwnedCreditCard(this.cardRepository, uuid, ownerId);

    assertRecordActive(card, new InactiveCreditCardError());

    return card;
  }

  private async installments(
    index: number,
    item: SimulatedItem,
    card: CreditCardEntity,
  ): Promise<SimulatedEntry[]> {
    const { amount, installmentCount } = item;

    if (amount < installmentCount) {
      throw new CreditCardInstallmentsExceedAmountError();
    }

    const firstMonth = await this.invoiceAssigner.referenceMonthFor(
      card,
      item.startDate,
    );

    return splitInstallments(amount, installmentCount).map(
      (installmentAmount, offset) => ({
        item: index,
        type: item.type,
        description: item.description,
        month: addMonthsToDate(firstMonth, offset),
        amount: installmentAmount,
        installment: { number: offset + 1, count: installmentCount },
        card,
      }),
    );
  }

  private async occurrences(
    index: number,
    item: SimulatedItem,
    card: CreditCardEntity | null,
    until: string,
  ): Promise<SimulatedEntry[]> {
    const entries: SimulatedEntry[] = [];

    for (const date of this.datesOf(item, until)) {
      entries.push({
        item: index,
        type: item.type,
        description: item.description,
        month: card
          ? await this.invoiceAssigner.referenceMonthFor(card, date)
          : firstDayOf(monthOf(date)),
        amount: item.amount,
        installment: null,
        card,
      });
    }

    return entries;
  }

  private datesOf(item: SimulatedItem, until: string): string[] {
    if (item.frequency === null) {
      return [item.startDate];
    }

    return scheduleDates(item.startDate, item.frequency, {
      after: null,
      until:
        item.endDate !== null && item.endDate < until ? item.endDate : until,
    });
  }
}
