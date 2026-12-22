import { ValidationError } from '@shared/domain/errors';

export class SimulatedItemBeforeCurrentMonthError extends ValidationError {
  constructor() {
    super('simulations.errors.item_before_current_month');
  }
}
