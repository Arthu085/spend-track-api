import pdfmake from 'pdfmake';
import type { AppConfigService } from '@core/config';
import { buildReportInput } from '@test/support/builders/report.builder';
import { mockOf } from '@test/support/mocks/mock-of';
import { PdfReportGeneratorService } from '../pdf-report-generator.service';

describe('PdfReportGeneratorService', () => {
  const generator = new PdfReportGeneratorService(
    mockOf<AppConfigService>({
      app: { name: 'App' } as AppConfigService['app'],
    }),
  );

  const pageCount = (pdf: Buffer) =>
    Number(/\/Count (\d+)/.exec(pdf.toString('latin1'))?.[1]);

  it('renders a single-page PDF', async () => {
    const pdf = await generator.generate(buildReportInput());

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pageCount(pdf)).toBe(1);
  });

  it.each([
    ['LANDSCAPE' as const, '[0 0 841.89 595.28]'],
    ['PORTRAIT' as const, '[0 0 595.28 841.89]'],
  ])('renders a %s page', async (orientation, mediaBox) => {
    const pdf = await generator.generate(buildReportInput({ orientation }));

    expect(pdf.toString('latin1')).toContain(`/MediaBox ${mediaBox}`);
  });

  it('continues on new pages when the rows do not fit', async () => {
    const rows = Array.from({ length: 60 }, (_, index) => [
      `User ${index}`,
      '',
    ]);

    const pdf = await generator.generate(buildReportInput({ rows }));

    expect(pageCount(pdf)).toBe(3);
  });

  it.each(['https://example.com/image.png', '/etc/hostname'])(
    'denies access to the resource %s',
    async (image) => {
      await expect(
        pdfmake.createPdf({ content: [{ image }] }).getBuffer(),
      ).rejects.toThrow(/denied by resource access policy/);
    },
  );
});
