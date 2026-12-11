import { ValidationError } from './validation.error';

export class ReportTooLargeError extends ValidationError {
  constructor(limit: number) {
    super('errors.report_too_large', { limit });
  }
}
