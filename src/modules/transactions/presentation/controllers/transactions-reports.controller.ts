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
import { GenerateTransactionsReportUseCase } from '../../application/use-cases/generate-transactions-report.use-case';
import { TransactionsReportQueryDto } from '../dto/input/transactions-report-query.dto';

@Controller('transactions/reports')
export class TransactionsReportsController {
  constructor(
    private readonly generateTransactionsReport: GenerateTransactionsReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.TRANSACTION })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('Transaction.report')
    .tags('transactions')
    .summary('Generate the report of your transactions as a PDF')
    .description(
      'Lists transactions by date, newest first. from/to are inclusive on date, and accountUuid matches the source or the destination account. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No transaction matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: TransactionsReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateTransactionsReport.execute({
      ...ownedReportRequest(query, actor, translate),
      period: reportPeriodOf(query),
      type: query.type,
      state: query.state,
      accountUuid: query.accountUuid,
      categoryUuid: query.categoryUuid,
    });

    return inlinePdf(pdf, 'transactions-report.pdf');
  }
}
