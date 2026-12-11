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
import { GenerateRecurrencesReportUseCase } from '../../application/use-cases/generate-recurrences-report.use-case';
import { RecurrencesReportQueryDto } from '../dto/input/recurrences-report-query.dto';

@Controller('recurrences/reports')
export class RecurrencesReportsController {
  constructor(
    private readonly generateRecurrencesReport: GenerateRecurrencesReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.RECURRENCE })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('Recurrence.report')
    .tags('recurrences')
    .summary('Generate the report of your recurrences as a PDF')
    .description(
      'Lists recurrences by description. Filters combine with AND. Scoped to the authenticated user, whatever abilities or roles the caller has. Text follows the request language. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No recurrence matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: RecurrencesReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateRecurrencesReport.execute({
      ...ownedReportRequest(query, actor, translate),
      type: query.type,
      state: query.state,
    });

    return inlinePdf(pdf, 'recurrences-report.pdf');
  }
}
