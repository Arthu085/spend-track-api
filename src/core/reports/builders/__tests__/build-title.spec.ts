import { REPORT_PAGE_SIZES } from '../../report-style';
import { buildTitle } from '../build-title';

describe('buildTitle', () => {
  const title = { text: 'Users', fontSize: 17, bold: true };

  it.each([
    ['LANDSCAPE' as const, 841.89],
    ['PORTRAIT' as const, 595.28],
  ])(
    'centers the title and the subtitle on a %s page',
    (orientation, pageWidth) => {
      const content = buildTitle(
        'Users',
        'November',
        REPORT_PAGE_SIZES[orientation],
      );

      const { absolutePosition, columns } = content as unknown as {
        absolutePosition: { x: number };
        columns: [{ width: number }];
      };

      expect(content).toMatchObject({
        columns: [
          {
            alignment: 'center',
            stack: [
              title,
              { text: 'November', fontSize: 10, color: '#595959' },
            ],
          },
        ],
      });
      expect(absolutePosition.x + columns[0].width / 2).toBeCloseTo(
        pageWidth / 2,
      );
    },
  );

  it('omits the subtitle line when there is none', () => {
    expect(
      buildTitle('Users', undefined, REPORT_PAGE_SIZES.LANDSCAPE),
    ).toMatchObject({ columns: [{ stack: [title] }] });
  });
});
