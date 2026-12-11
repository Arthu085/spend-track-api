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
import { GenerateInvestmentsReportUseCase } from '../../application/use-cases/generate-investments-report.use-case';
import { InvestmentsReportQueryDto } from '../dto/input/investments-report-query.dto';

@Controller('investments/reports')
export class InvestmentsReportsController {
  constructor(
    private readonly generateInvestmentsReport: GenerateInvestmentsReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.INVESTMENT })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('Investment.report')
    .tags('investments')
    .summary('Generate the report of your investments as a PDF')
    .description(
      'Lists active investments by name, with their current values. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No investment matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: InvestmentsReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateInvestmentsReport.execute({
      ...ownedReportRequest(query, actor, translate),
      type: query.type,
      includeInactive: query.includeInactive,
    });

    return inlinePdf(pdf, 'investments-report.pdf');
  }
}
