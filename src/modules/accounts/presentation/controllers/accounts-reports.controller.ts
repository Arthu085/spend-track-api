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
import { inlinePdf, ownedReportRequest } from '@shared/presentation/reports';
import { ReportThrottle } from '@shared/presentation/throttling';
import { GenerateAccountsReportUseCase } from '../../application/use-cases/generate-accounts-report.use-case';
import { AccountsReportQueryDto } from '../dto/input/accounts-report-query.dto';

@Controller('accounts/reports')
export class AccountsReportsController {
  constructor(
    private readonly generateAccountsReport: GenerateAccountsReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.ACCOUNT })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('Account.report')
    .tags('accounts')
    .summary('Generate the report of your accounts as a PDF')
    .description(
      'Lists active accounts by name, with their current balances. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No account matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: AccountsReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateAccountsReport.execute({
      ...ownedReportRequest(query, actor, translate),
      type: query.type,
      includeInactive: query.includeInactive,
    });

    return inlinePdf(pdf, 'accounts-report.pdf');
  }
}
