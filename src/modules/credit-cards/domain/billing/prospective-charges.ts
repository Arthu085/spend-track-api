import { randomUUID } from 'node:crypto';
import { monthOf } from '@shared/domain/calendar';
import { CreditCardInvoiceEntity } from '../entities/credit-card-invoice.entity';
import type { CreditCardEntity } from '../entities/credit-card.entity';
import { invoiceCycleOf } from './invoice-cycle';
import type { InvoiceTotals } from './invoice-statement';

export interface ProspectiveCharge {
  card: CreditCardEntity;
  referenceMonth: string;
  amount: number;
}

function emptyInvoiceOf(
  card: CreditCardEntity,
  referenceMonth: string,
): InvoiceTotals {
  return {
    invoice: CreditCardInvoiceEntity.create({
      ...invoiceCycleOf(card, monthOf(referenceMonth)),
      uuid: randomUUID(),
      card,
    }),
    charges: 0,
    credits: 0,
    paid: 0,
  };
}

export function withProspectiveCharges(
  totals: readonly InvoiceTotals[],
  charges: readonly ProspectiveCharge[],
): InvoiceTotals[] {
  const result = [...totals];

  for (const { card, referenceMonth, amount } of charges) {
    const index = result.findIndex(
      ({ invoice }) =>
        invoice.card.id === card.id &&
        invoice.referenceMonth === referenceMonth,
    );

    if (index === -1) {
      result.push({ ...emptyInvoiceOf(card, referenceMonth), charges: amount });
    } else {
      result[index] = {
        ...result[index],
        charges: result[index].charges + amount,
      };
    }
  }

  return result;
}
