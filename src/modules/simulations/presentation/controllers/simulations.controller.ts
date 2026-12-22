import { Body, Controller, HttpStatus } from '@nestjs/common';
import { Subject } from '@shared/domain/authorization/subject';
import { Action } from '@shared/domain/enums/action.enum';
import { endpoint } from '@shared/presentation/builders';
import { CurrentActor } from '@shared/presentation/decorators';
import type { AuthenticatedUser } from '@shared/presentation/http';
import { SimulateMonthsUseCase } from '../../application/use-cases/simulate-months.use-case';
import { SimulateMonthsDto } from '../dto/input/simulate-months.dto';
import { MonthSimulationResponseDto } from '../dto/output/month-simulation.response';

@Controller('simulations')
export class SimulationsController {
  constructor(private readonly simulateMonths: SimulateMonthsUseCase) {}

  @(endpoint()
    .post()
    .httpCode(HttpStatus.OK)
    .ability({ action: Action.READ, subject: Subject.DASHBOARD })
    .successMessage('success.ok')
    .tags('simulations')
    .summary('Compare the coming months with and without hypothetical items')
    .description(
      "Computed from the caller's own records only and stores nothing, so it needs only READ on DASHBOARD. Amounts are decimal strings in BRL.",
    )
    .body(SimulateMonthsDto)
    .response(MonthSimulationResponseDto, HttpStatus.OK)
    .errorResponse(HttpStatus.NOT_FOUND, 'Credit card not found')
    .errorResponse(HttpStatus.CONFLICT, 'The credit card is inactive')
    .errorResponse(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'An item starts before the current month, or its installments are smaller than one cent',
    )
    .build())
  async simulate(
    @Body() body: SimulateMonthsDto,
    @CurrentActor() actor: AuthenticatedUser,
  ): Promise<MonthSimulationResponseDto> {
    return MonthSimulationResponseDto.fromDomain(
      await this.simulateMonths.execute({
        ownerId: actor.id,
        items: body.items.map((item) => item.toItem()),
      }),
    );
  }
}
