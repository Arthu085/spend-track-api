import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

const BOOLEAN_TEXTS = new Map<unknown, boolean>([
  ['true', true],
  ['false', false],
]);

export function BooleanFilterField(description: string): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ type: Boolean, default: false, description }),
    Transform(
      ({ value }: { value: unknown }) => BOOLEAN_TEXTS.get(value) ?? value,
    ),
    IsOptional(),
    IsBoolean({ message: i18nValidationMessage('validation.IS_BOOLEAN') }),
  );
}
