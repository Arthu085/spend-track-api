import { REPORT_PAGE_SIZES } from '../../report-style';
import { buildFrame } from '../build-frame';

describe('buildFrame', () => {
  it.each([
    ['LANDSCAPE' as const, 801.89, 555.28],
    ['PORTRAIT' as const, 555.28, 801.89],
  ])(
    'draws one border 20 pt from every edge of a %s page',
    (orientation, w, h) => {
      expect(buildFrame(REPORT_PAGE_SIZES[orientation])).toEqual({
        absolutePosition: { x: 0, y: 0 },
        canvas: [
          {
            type: 'rect',
            x: 20,
            y: 20,
            w: expect.closeTo(w) as number,
            h: expect.closeTo(h) as number,
            lineWidth: 1,
            lineColor: '#434343',
          },
        ],
      });
    },
  );
});
