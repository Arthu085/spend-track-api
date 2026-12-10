import type { ReportOrientation } from '@shared/application/ports';

export interface ReportPageSize {
  width: number;
  height: number;
}

export const REPORT_PAGE_SIZES: Record<ReportOrientation, ReportPageSize> = {
  LANDSCAPE: { width: 841.89, height: 595.28 },
  PORTRAIT: { width: 595.28, height: 841.89 },
};

const FRAME = { offset: 20, lineWidth: 1, color: '#434343' };

const FRAME_INNER_EDGE = FRAME.offset + FRAME.lineWidth / 2;

const CONTENT_INSET = FRAME.offset + 14;

const ISSUE_BOX = {
  width: 148,
  fontSize: 8,
  fillColor: '#f0f0f0',
  lineWidth: 0.75,
  lineColor: FRAME.color,
  paddingStart: 6,
  paddingEnd: 5,
  paddingVertical: 3,
};

const HEADER_SIDE_WIDTH = FRAME_INNER_EDGE + ISSUE_BOX.width + 6;

export const REPORT_STYLE = {
  font: 'Roboto',

  mutedColor: '#595959',

  pageMargins: {
    left: CONTENT_INSET,
    top: 96,
    right: CONTENT_INSET,
    bottom: 50,
  },

  frame: FRAME,

  appName: {
    fontSize: 9,
    x: CONTENT_INSET,
    y: FRAME_INNER_EDGE + 12,
    width: HEADER_SIDE_WIDTH - CONTENT_INSET,
  },

  title: {
    fontSize: 17,
    subtitleFontSize: 10,
    subtitleSpacing: 3,
    sideWidth: HEADER_SIDE_WIDTH,
    y: FRAME_INNER_EDGE + 16,
  },

  issueBox: {
    ...ISSUE_BOX,
    frameInnerEdge: FRAME_INNER_EDGE,
    contentWidth:
      ISSUE_BOX.width -
      ISSUE_BOX.lineWidth -
      ISSUE_BOX.paddingStart -
      ISSUE_BOX.paddingEnd,
  },

  table: {
    frameInnerEdge: FRAME_INNER_EDGE,
    fontSize: 9,
    headingFillColor: '#e8e8e8',
    lineWidth: 0.5,
    lineColor: '#8c8c8c',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },

  footer: { fontSize: 8.5, marginTop: 10 },
} as const;
