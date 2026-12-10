import { Module } from '@nestjs/common';
import { REPORT_GENERATOR } from '@shared/application/ports';
import { PdfReportGeneratorService } from './services/pdf-report-generator.service';

@Module({
  providers: [
    { provide: REPORT_GENERATOR, useClass: PdfReportGeneratorService },
  ],
  exports: [REPORT_GENERATOR],
})
export class CoreReportsModule {}
