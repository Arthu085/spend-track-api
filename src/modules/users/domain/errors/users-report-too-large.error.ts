import { ValidationError } from '@shared/domain/errors';

export class UsersReportTooLargeError extends ValidationError {
  constructor(limit: number) {
    super('users.errors.report_too_large', { limit });
  }
}
