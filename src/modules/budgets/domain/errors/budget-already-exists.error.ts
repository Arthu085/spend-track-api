import { ConflictError } from '@shared/domain/errors';

export class BudgetAlreadyExistsError extends ConflictError {
  constructor() {
    super('budgets.errors.budget_already_exists');
  }
}
