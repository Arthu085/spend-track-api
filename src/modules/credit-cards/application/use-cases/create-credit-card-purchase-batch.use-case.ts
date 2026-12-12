import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_MANAGER,
  type TransactionManagerPort,
} from '@shared/application/ports';
import type { CreditCardPurchaseEntity } from '../../domain/entities/credit-card-purchase.entity';
import {
  CREDIT_CARD_REPOSITORY,
  type CreditCardRepository,
} from '../../domain/repositories/credit-card.repository';
import {
  CreateCreditCardPurchaseUseCase,
  type CreateCreditCardPurchaseInput,
} from './create-credit-card-purchase.use-case';

export type CreditCardPurchaseBatchItem = Omit<
  CreateCreditCardPurchaseInput,
  'ownerId'
>;

@Injectable()
export class CreateCreditCardPurchaseBatchUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepository: CreditCardRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: TransactionManagerPort,
    private readonly createPurchase: CreateCreditCardPurchaseUseCase,
  ) {}

  async execute(
    ownerId: number,
    purchases: readonly CreditCardPurchaseBatchItem[],
  ): Promise<CreditCardPurchaseEntity[]> {
    return this.transactionManager.runInTransaction(async () => {
      await this.cardRepository.lockOwnerCards(ownerId);

      const created: CreditCardPurchaseEntity[] = [];

      for (const purchase of purchases) {
        created.push(
          await this.createPurchase.execute({ ...purchase, ownerId }),
        );
      }

      return created;
    });
  }
}
