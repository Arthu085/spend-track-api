import { DAY_IN_MS, SECOND_IN_MS } from './durations';

// Searches for the first instant of the day instead of subtracting the zone's
// offset from midnight, because a clock change can skip or repeat midnight.
export function startOfDayInTimeZone(
  date: string,
  timeZone: string,
  daysLater = 0,
): Date {
  const midnight = Date.parse(date) + daysLater * DAY_IN_MS;
  const wallClockAt = createWallClock(timeZone);

  let before = midnight - DAY_IN_MS;
  let after = midnight + 2 * DAY_IN_MS;

  while (after - before > SECOND_IN_MS) {
    const middle =
      before + Math.floor((after - before) / (2 * SECOND_IN_MS)) * SECOND_IN_MS;

    if (wallClockAt(middle) >= midnight) {
      after = middle;
    } else {
      before = middle;
    }
  }

  return new Date(after);
}

function createWallClock(timeZone: string): (instant: number) => number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });

  return (instant) => {
    const parts = new Map(
      formatter
        .formatToParts(instant)
        .map(({ type, value }) => [type, Number(value)]),
    );

    const read = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? 0;

    return Date.UTC(
      read('year'),
      read('month') - 1,
      read('day'),
      read('hour'),
      read('minute'),
      read('second'),
    );
  };
}
