import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { isTimeZone, ValidateBy } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

const UTC_OFFSET_PATTERN = /^[+-]/;

export function TimeZoneField(): PropertyDecorator {
  return applyDecorators(
    ApiProperty({
      type: String,
      example: 'America/Sao_Paulo',
      description: 'IANA time zone name. UTC offsets are not accepted.',
    }),
    ValidateBy(
      {
        name: 'isIanaTimeZone',
        validator: {
          validate: (value: unknown) =>
            isTimeZone(value) && !UTC_OFFSET_PATTERN.test(String(value)),
        },
      },
      { message: i18nValidationMessage('validation.IS_TIME_ZONE') },
    ),
  );
}
