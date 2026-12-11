import { ValidateBy, type ValidationArguments } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export function NotBefore(startProperty: string): PropertyDecorator {
  return ValidateBy(
    {
      name: 'notBefore',
      constraints: [startProperty],
      validator: {
        validate: (end: unknown, args?: ValidationArguments) => {
          const start = (args?.object as Record<string, unknown>)[
            startProperty
          ];

          return (
            typeof start !== 'string' || typeof end !== 'string' || start <= end
          );
        },
      },
    },
    { message: i18nValidationMessage('validation.NOT_BEFORE') },
  );
}
