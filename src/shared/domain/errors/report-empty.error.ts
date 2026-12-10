import { ValidationError } from './validation.error';

export class ReportEmptyError extends ValidationError {
  constructor() {
    super('errors.report_empty');
  }
}
