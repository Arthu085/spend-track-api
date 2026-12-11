import { StreamableFile } from '@nestjs/common';
import type {
  OwnedReportRequest,
  ReportDateRange,
} from '@shared/application/reports';
import type { Translate } from '../decorators';
import type { ReportPeriodQueryDto, ReportQueryDto } from '../dto';
import type { AuthenticatedUser } from '../http';

export function ownedReportRequest(
  { orientation, timeZone }: ReportQueryDto,
  actor: AuthenticatedUser,
  translate: Translate,
): OwnedReportRequest {
  return {
    ownerId: actor.id,
    issuedBy: actor.name,
    orientation,
    timeZone,
    translate,
  };
}

export function reportPeriodOf({
  from,
  to,
}: ReportPeriodQueryDto): ReportDateRange | undefined {
  return from !== undefined && to !== undefined ? { from, to } : undefined;
}

export function inlinePdf(pdf: Buffer, fileName: string): StreamableFile {
  return new StreamableFile(pdf, {
    type: 'application/pdf',
    disposition: `inline; filename="${fileName}"`,
  });
}
