import { Throttle } from '@nestjs/throttler';
import { MINUTE_IN_MS } from '../../application/time';

export const REPORT_THROTTLE_LIMIT = 10;

export const ReportThrottle = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { limit: REPORT_THROTTLE_LIMIT, ttl: MINUTE_IN_MS } });
