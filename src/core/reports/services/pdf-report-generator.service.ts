import { Injectable } from '@nestjs/common';
import pdfmake from 'pdfmake';
import { AppConfigService } from '@core/config';
import type { Report, ReportGeneratorPort } from '@shared/application/ports';
import { buildReport } from '../builders/build-report';
import { configurePdfmake } from '../configure-pdfmake';
import { createTextMeasurer } from '../text/create-text-measurer';

@Injectable()
export class PdfReportGeneratorService implements ReportGeneratorPort {
  constructor(private readonly config: AppConfigService) {
    configurePdfmake();
  }

  generate(report: Report): Promise<Buffer> {
    const definition = buildReport(report, {
      appName: this.config.app.name,
      measureText: createTextMeasurer(),
    });

    return pdfmake.createPdf(definition).getBuffer();
  }
}
