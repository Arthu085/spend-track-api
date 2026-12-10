import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  DEFAULT_REPORT_ORIENTATION,
  REPORT_ORIENTATIONS,
} from '@shared/application/ports';

export function ReportOrientationField(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({
      enum: [...REPORT_ORIENTATIONS],
      default: DEFAULT_REPORT_ORIENTATION,
      description: 'Page orientation of the PDF.',
    }),
    IsOptional(),
    IsIn(REPORT_ORIENTATIONS, {
      message: i18nValidationMessage('validation.IS_ENUM'),
    }),
  );
}
