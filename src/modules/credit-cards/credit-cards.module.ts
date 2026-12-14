import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoreReportsModule } from '@core/reports';
import { AccountsModule } from '@modules/accounts/accounts.module';
import { TransactionCategoriesModule } from '@modules/transaction-categories/transaction-categories.module';
import { CREDIT_CARD_PENDING_OPERATIONS } from './application/ports/credit-card-pending-operations.port';
import { CreditCardInvoiceAssigner } from './application/services/credit-card-invoice-assigner';
import { CreditCardPaymentLedger } from './application/services/credit-card-payment-ledger';
import { CreditCardPendingOperationSources } from './application/services/credit-card-pending-operation-sources';
import { CreditCardStatements } from './application/services/credit-card-statements';
import { CancelCreditCardPaymentUseCase } from './application/use-cases/cancel-credit-card-payment.use-case';
import { CreateCreditCardPurchaseBatchUseCase } from './application/use-cases/create-credit-card-purchase-batch.use-case';
import { CreateCreditCardPurchaseUseCase } from './application/use-cases/create-credit-card-purchase.use-case';
import { CreateCreditCardRefundUseCase } from './application/use-cases/create-credit-card-refund.use-case';
import { CreateCreditCardUseCase } from './application/use-cases/create-credit-card.use-case';
import { DeleteCreditCardPurchaseUseCase } from './application/use-cases/delete-credit-card-purchase.use-case';
import { DeleteCreditCardRefundUseCase } from './application/use-cases/delete-credit-card-refund.use-case';
import { DeleteCreditCardUseCase } from './application/use-cases/delete-credit-card.use-case';
import { GenerateCreditCardPurchasesReportUseCase } from './application/use-cases/generate-credit-card-purchases-report.use-case';
import { GenerateCreditCardsReportUseCase } from './application/use-cases/generate-credit-cards-report.use-case';
import { GetCreditCardInvoiceUseCase } from './application/use-cases/get-credit-card-invoice.use-case';
import { GetCreditCardPurchaseUseCase } from './application/use-cases/get-credit-card-purchase.use-case';
import { GetCreditCardPendingOperationsUseCase } from './application/use-cases/get-credit-card-pending-operations.use-case';
import { GetCreditCardUseCase } from './application/use-cases/get-credit-card.use-case';
import { ListCreditCardInvoicesUseCase } from './application/use-cases/list-credit-card-invoices.use-case';
import { ListCreditCardPurchasesUseCase } from './application/use-cases/list-credit-card-purchases.use-case';
import { ListCreditCardsUseCase } from './application/use-cases/list-credit-cards.use-case';
import { PayCreditCardInvoiceUseCase } from './application/use-cases/pay-credit-card-invoice.use-case';
import { RecordHistoricalSettlementUseCase } from './application/use-cases/record-historical-settlement.use-case';
import { UpdateCreditCardPurchaseUseCase } from './application/use-cases/update-credit-card-purchase.use-case';
import { UpdateCreditCardStatusUseCase } from './application/use-cases/update-credit-card-status.use-case';
import { UpdateCreditCardUseCase } from './application/use-cases/update-credit-card.use-case';
import { CREDIT_CARD_INVOICE_REPOSITORY } from './domain/repositories/credit-card-invoice.repository';
import { CREDIT_CARD_PAYMENT_REPOSITORY } from './domain/repositories/credit-card-payment.repository';
import { CREDIT_CARD_PURCHASE_REPOSITORY } from './domain/repositories/credit-card-purchase.repository';
import { CREDIT_CARD_REFUND_REPOSITORY } from './domain/repositories/credit-card-refund.repository';
import { CREDIT_CARD_REPOSITORY } from './domain/repositories/credit-card.repository';
import { CreditCardInstallmentOrmEntity } from './infrastructure/persistence/entities/credit-card-installment.orm-entity';
import { CreditCardInvoiceOrmEntity } from './infrastructure/persistence/entities/credit-card-invoice.orm-entity';
import { CreditCardPaymentOrmEntity } from './infrastructure/persistence/entities/credit-card-payment.orm-entity';
import { CreditCardPurchaseOrmEntity } from './infrastructure/persistence/entities/credit-card-purchase.orm-entity';
import { CreditCardRefundOrmEntity } from './infrastructure/persistence/entities/credit-card-refund.orm-entity';
import { CreditCardOrmEntity } from './infrastructure/persistence/entities/credit-card.orm-entity';
import { TypeOrmCreditCardInvoiceRepository } from './infrastructure/persistence/repositories/typeorm-credit-card-invoice.repository';
import { TypeOrmCreditCardPaymentRepository } from './infrastructure/persistence/repositories/typeorm-credit-card-payment.repository';
import { TypeOrmCreditCardPurchaseRepository } from './infrastructure/persistence/repositories/typeorm-credit-card-purchase.repository';
import { TypeOrmCreditCardRefundRepository } from './infrastructure/persistence/repositories/typeorm-credit-card-refund.repository';
import { TypeOrmCreditCardRepository } from './infrastructure/persistence/repositories/typeorm-credit-card.repository';
import { CreditCardInvoicesController } from './presentation/controllers/credit-card-invoices.controller';
import { CreditCardPurchasesController } from './presentation/controllers/credit-card-purchases.controller';
import { CreditCardsController } from './presentation/controllers/credit-cards.controller';
import { CreditCardsReportsController } from './presentation/controllers/credit-cards-reports.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CreditCardOrmEntity,
      CreditCardInvoiceOrmEntity,
      CreditCardPurchaseOrmEntity,
      CreditCardInstallmentOrmEntity,
      CreditCardRefundOrmEntity,
      CreditCardPaymentOrmEntity,
    ]),
    AccountsModule,
    TransactionCategoriesModule,
    CoreReportsModule,
  ],
  controllers: [
    CreditCardsReportsController,
    CreditCardsController,
    CreditCardInvoicesController,
    CreditCardPurchasesController,
  ],
  providers: [
    { provide: CREDIT_CARD_REPOSITORY, useClass: TypeOrmCreditCardRepository },
    {
      provide: CREDIT_CARD_INVOICE_REPOSITORY,
      useClass: TypeOrmCreditCardInvoiceRepository,
    },
    {
      provide: CREDIT_CARD_PURCHASE_REPOSITORY,
      useClass: TypeOrmCreditCardPurchaseRepository,
    },
    {
      provide: CREDIT_CARD_REFUND_REPOSITORY,
      useClass: TypeOrmCreditCardRefundRepository,
    },
    {
      provide: CREDIT_CARD_PAYMENT_REPOSITORY,
      useClass: TypeOrmCreditCardPaymentRepository,
    },
    CreditCardInvoiceAssigner,
    CreditCardStatements,
    CreditCardPaymentLedger,
    {
      provide: CREDIT_CARD_PENDING_OPERATIONS,
      useClass: CreditCardPendingOperationSources,
    },
    ListCreditCardsUseCase,
    GenerateCreditCardsReportUseCase,
    GetCreditCardUseCase,
    ListCreditCardInvoicesUseCase,
    GetCreditCardPendingOperationsUseCase,
    CreateCreditCardUseCase,
    UpdateCreditCardUseCase,
    UpdateCreditCardStatusUseCase,
    DeleteCreditCardUseCase,
    GetCreditCardInvoiceUseCase,
    PayCreditCardInvoiceUseCase,
    RecordHistoricalSettlementUseCase,
    CancelCreditCardPaymentUseCase,
    ListCreditCardPurchasesUseCase,
    GenerateCreditCardPurchasesReportUseCase,
    GetCreditCardPurchaseUseCase,
    CreateCreditCardPurchaseUseCase,
    CreateCreditCardPurchaseBatchUseCase,
    CreateCreditCardRefundUseCase,
    UpdateCreditCardPurchaseUseCase,
    DeleteCreditCardPurchaseUseCase,
    DeleteCreditCardRefundUseCase,
  ],
  exports: [
    CREDIT_CARD_REPOSITORY,
    CREDIT_CARD_PURCHASE_REPOSITORY,
    CREDIT_CARD_PENDING_OPERATIONS,
    CreditCardStatements,
    CreditCardInvoiceAssigner,
    CreateCreditCardPurchaseUseCase,
  ],
})
export class CreditCardsModule {}
