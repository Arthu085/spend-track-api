import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TimeZoneField } from '../time-zone-field.decorator';

class TimeZoneFieldTestDto {
  @TimeZoneField()
  timeZone!: string;
}

async function errorsFor(timeZone: unknown) {
  return validate(plainToInstance(TimeZoneFieldTestDto, { timeZone }));
}

describe('TimeZoneField', () => {
  it.each(['America/Sao_Paulo', 'Asia/Calcutta', 'Etc/GMT+3', 'UTC'])(
    'accepts the IANA name %p',
    async (timeZone) => {
      await expect(errorsFor(timeZone)).resolves.toHaveLength(0);
    },
  );

  it.each([
    '+03:00',
    '-0300',
    'Mars/Phobos',
    '',
    undefined,
    null,
    3,
    ['UTC', 'UTC'],
  ])('rejects %p', async (timeZone) => {
    const errors = await errorsFor(timeZone);

    expect(errors[0].constraints).toHaveProperty('isIanaTimeZone');
  });
});
