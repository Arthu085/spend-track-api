import type { RecordStatus } from '@shared/domain/enums/record-status.enum';
import { translateOrFallback } from './translate-or-fallback';

export function recordStatusLabel(
  status: RecordStatus,
  translate: (key: string) => string,
): string {
  return translateOrFallback(
    translate,
    `enums.record_status.${status.toLowerCase()}`,
    status,
  );
}
