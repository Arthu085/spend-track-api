import { Body, Controller, HttpStatus, Param } from '@nestjs/common';
import { Action } from '@shared/domain/enums/action.enum';
import { Subject } from '@shared/domain/authorization/subject';
import { parseMoney } from '@shared/domain/money';
import { endpoint } from '@shared/presentation/builders';
import {
  CurrentActor,
  Translator,
  type Translate,
} from '@shared/presentation/decorators';
import type { AuthenticatedUser } from '@shared/presentation/http';
import type { SaveBudgetInput } from '../../application/services/budget-limits';
import { CreateBudgetUseCase } from '../../application/use-cases/create-budget.use-case';
import { DeleteBudgetUseCase } from '../../application/use-cases/delete-budget.use-case';
import { GetBudgetUseCase } from '../../application/use-cases/get-budget.use-case';
import { UpdateBudgetUseCase } from '../../application/use-cases/update-budget.use-case';
import { BudgetMonthParamsDto } from '../dto/input/budget-month-params.dto';
import { SaveBudgetDto } from '../dto/input/save-budget.dto';
import { BudgetResponseDto } from '../dto/output/budget.response';

const OWNERSHIP_NOTE =
  "Always scoped to the caller's own budget, whatever abilities or roles the caller has.";

const LIMITS_NOTE =
  'Other months never change. Budgets never block transactions: spending above a limit only changes the dashboard indicators.';

function toSaveBudgetInput(
  params: BudgetMonthParamsDto,
  dto: SaveBudgetDto,
  actor: AuthenticatedUser,
): SaveBudgetInput {
  return {
    ownerId: actor.id,
    year: params.year,
    month: params.month,
    totalLimit: dto.totalLimit === null ? null : parseMoney(dto.totalLimit),
    categoryLimits: dto.categoryLimits.map((entry) => ({
      categoryUuid: entry.categoryUuid,
      limit: parseMoney(entry.limit),
    })),
  };
}

@Controller('budgets')
export class BudgetsController {
  constructor(
    private readonly getBudget: GetBudgetUseCase,
    private readonly createBudget: CreateBudgetUseCase,
    private readonly updateBudget: UpdateBudgetUseCase,
    private readonly deleteBudget: DeleteBudgetUseCase,
  ) {}

  @(endpoint()
    .get(':year/:month')
    .ability({ action: Action.READ, subject: Subject.BUDGET })
    .successMessage('success.ok')
    .tags('budgets')
    .summary('Get your budget for a month')
    .description(
      `Returns the overall and category limits saved for the month. A month without a budget answers with a null totalLimit, no category limits, and a null updatedAt. Spending against the limits is in GET /dashboard. ${OWNERSHIP_NOTE}`,
    )
    .response(BudgetResponseDto)
    .build())
  async findMine(
    @Param() params: BudgetMonthParamsDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<BudgetResponseDto> {
    const budget = await this.getBudget.execute({
      ownerId: actor.id,
      year: params.year,
      month: params.month,
    });

    return BudgetResponseDto.fromDomain(budget, translate);
  }

  @(endpoint()
    .post(':year/:month')
    .httpCode(HttpStatus.CREATED)
    .ability({ action: Action.CREATE, subject: Subject.BUDGET })
    .ability({ action: Action.READ, subject: Subject.BUDGET })
    .audit('Budget.create')
    .successMessage('success.created')
    .tags('budgets')
    .summary('Create your budget for a month')
    .description(
      `Creates the overall limit and category limits of a month that has no budget yet; use PUT to replace an existing one. ${LIMITS_NOTE} ${OWNERSHIP_NOTE}`,
    )
    .errorResponse(HttpStatus.NOT_FOUND, 'Transaction category not found.')
    .errorResponse(
      HttpStatus.CONFLICT,
      'The month already has a budget, or a transaction category is inactive.',
    )
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No limit set, or a category is not an expense category.',
    )
    .body(SaveBudgetDto)
    .response(BudgetResponseDto)
    .build())
  async createMine(
    @Param() params: BudgetMonthParamsDto,
    @Body() dto: SaveBudgetDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<BudgetResponseDto> {
    const budget = await this.createBudget.execute(
      toSaveBudgetInput(params, dto, actor),
    );

    return BudgetResponseDto.fromDomain(budget, translate);
  }

  @(endpoint()
    .put(':year/:month')
    .ability({ action: Action.UPDATE, subject: Subject.BUDGET })
    .ability({ action: Action.READ, subject: Subject.BUDGET })
    .audit('Budget.update')
    .successMessage('success.updated')
    .tags('budgets')
    .summary('Replace your budget for a month')
    .description(
      `Replaces the overall limit and every category limit of a month that already has a budget; use POST to create one. ${LIMITS_NOTE} ${OWNERSHIP_NOTE}`,
    )
    .errorResponse(
      HttpStatus.NOT_FOUND,
      'The month has no budget, or transaction category not found.',
    )
    .errorResponse(HttpStatus.CONFLICT, 'Transaction category is inactive.')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'No limit set, or a category is not an expense category.',
    )
    .body(SaveBudgetDto)
    .response(BudgetResponseDto)
    .build())
  async replaceMine(
    @Param() params: BudgetMonthParamsDto,
    @Body() dto: SaveBudgetDto,
    @CurrentActor() actor: AuthenticatedUser,
    @Translator() translate: Translate,
  ): Promise<BudgetResponseDto> {
    const budget = await this.updateBudget.execute(
      toSaveBudgetInput(params, dto, actor),
    );

    return BudgetResponseDto.fromDomain(budget, translate);
  }

  @(endpoint()
    .delete(':year/:month')
    .ability({ action: Action.DELETE, subject: Subject.BUDGET })
    .ability({ action: Action.READ, subject: Subject.BUDGET })
    .audit('Budget.delete')
    .successMessage('success.deleted')
    .tags('budgets')
    .summary('Remove your budget for a month')
    .description(
      `Removes the overall and category limits of the month; transactions never change. ${OWNERSHIP_NOTE}`,
    )
    .errorResponse(HttpStatus.NOT_FOUND, 'The month has no budget.')
    .build())
  async removeMine(
    @Param() params: BudgetMonthParamsDto,
    @CurrentActor() actor: AuthenticatedUser,
  ): Promise<void> {
    await this.deleteBudget.execute({
      ownerId: actor.id,
      year: params.year,
      month: params.month,
    });
  }
}
