import {
  Controller,
  Header,
  HttpStatus,
  Query,
  StreamableFile,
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
import { ReportThrottle } from '@shared/presentation/throttling';
import { GenerateUsersReportUseCase } from '../../application/use-cases/generate-users-report.use-case';
import { UsersReportQueryDto } from '../dto/input/users-report-query.dto';

@Controller('users/reports')
export class UsersReportsController {
  constructor(
    private readonly generateUsersReport: GenerateUsersReportUseCase,
  ) {}

  @(endpoint()
    .get('list')
    .ability({ action: Action.READ, subject: Subject.USER })
    .use(ReportThrottle())
    .use(Header('Cache-Control', 'no-store'))
    .audit('User.report')
    .tags('users')
    .summary('Generate the user report as a PDF')
    .description(
      'Lists users by name. Filters combine with AND; without filters, the report has every active user. Deleted users are never included. Text follows the request language, and dates follow `timeZone`. Limited to 10 requests per minute.',
    )
    .pdfResponse('The PDF file, without the response envelope.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No user matches the filters, or more than 2,000 do.',
    )
    .build())
  async list(
    @Query() query: UsersReportQueryDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<StreamableFile> {
    const pdf = await this.generateUsersReport.execute({
      createdPeriod:
        query.createdFrom !== undefined && query.createdTo !== undefined
          ? { from: query.createdFrom, to: query.createdTo }
          : undefined,
      userUuids: query.userUuids,
      includeInactive: query.includeInactive,
      orientation: query.orientation,
      timeZone: query.timeZone,
      issuedBy: actor.name,
      translate,
    });

    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'inline; filename="users-report.pdf"',
    });
  }
}
