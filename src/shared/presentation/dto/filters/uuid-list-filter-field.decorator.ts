import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export function UuidListFilterField(options: {
  maxSize: number;
  description: string;
}): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({
      type: [String],
      format: 'uuid',
      maxItems: options.maxSize,
      uniqueItems: true,
      description: options.description,
    }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? [value] : value,
    ),
    IsOptional(),
    IsArray({ message: i18nValidationMessage('validation.IS_ARRAY') }),
    ArrayMaxSize(options.maxSize, {
      message: i18nValidationMessage('validation.ARRAY_MAX_SIZE'),
    }),
    ArrayUnique({ message: i18nValidationMessage('validation.ARRAY_UNIQUE') }),
    IsUUID(undefined, {
      each: true,
      message: i18nValidationMessage('validation.IS_UUID'),
    }),
  );
}
