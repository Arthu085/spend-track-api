import { ValidationError } from '@shared/domain/errors';

export class UsersReportEmptyError extends ValidationError {
  constructor() {
    super('users.errors.report_empty');
  }
}
