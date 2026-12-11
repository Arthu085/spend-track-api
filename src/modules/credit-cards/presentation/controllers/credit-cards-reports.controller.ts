import {
  Controller,
  Header,
  HttpStatus,
  Query,
  type StreamableFile,
} from '@nestjs/common';
import { Action } from '@shared/domain/enums/action.enum';
import { Subject } from '@shared/domain/authorization/subject';
import { endpoint } from '@shared/presentation/builders';
import {
  CurrentActor,
  Translator,
  type Translate,
} from '@shared/presentation/decorators';
import type { AuthenticatedUser } from '@shared/presentation/http';
import {
  inlinePdf,
  ownedReportRequest,
  reportPeriodOf,
} from '@shared/presentation/reports';
import { ReportThrottle } from '@shared/presentation/throttling';
import { GenerateCreditCardPurchasesReportUseCase } from '../../application/use-cases/generate-credit-card-purchases-report.use-case';
import { GenerateCreditCardsReportUseCase } from '../../application/use-cases/generate-credit-cards-report.use-case';
import { CreditCardPurchasesReportQueryDto } from '../dto/input/credit-card-purchases-report-query.dto';
import { CreditCardsReportQueryDto } from '../dto/input/credit-cards-report-query.dto';

@Controller('credit-cards/reports')
export class CreditCardsReportsController {
  constructor(
    private readonly generateCreditCardPurchasesReport: GenerateCreditCardPurchasesReportUseCase,
    private readonly generateCreditCardsReport: GenerateCreditCardsReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.CREDIT_CARD })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('CreditCard.report')
    .tags('credit-cards')
    .summary('Generate the report of your credit cards as a PDF')
    .description(
      'Lists active cards by name, with their outstanding amounts and available limits. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No card matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: CreditCardsReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateCreditCardsReport.execute({
      ...ownedReportRequest(query, actor, translate),
      includeInactive: query.includeInactive,
    });

    return inlinePdf(pdf, 'credit-cards-report.pdf');
  }

  @(endpoint()
    .get('purchases')
    .ability({ action: Action.READ, subject: Subject.CREDIT_CARD })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('CreditCardPurchase.report')
    .tags('credit-cards')
    .summary('Generate the report of your credit card purchases as a PDF')
    .description(
      'Lists purchases by purchase date, newest first. from/to are inclusive on purchaseDate. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No purchase matches the filters, or more than 2,000 do.',
    )
    .build())
  async purchases(
    @Query() query: CreditCardPurchasesReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateCreditCardPurchasesReport.execute({
      ...ownedReportRequest(query, actor, translate),
      period: reportPeriodOf(query),
      cardUuid: query.cardUuid,
      categoryUuid: query.categoryUuid,
    });

    return inlinePdf(pdf, 'credit-card-purchases-report.pdf');
  }
}
