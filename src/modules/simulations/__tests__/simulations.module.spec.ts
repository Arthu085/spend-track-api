import { registeredRoutesOf } from '@test/support/http/registered-routes';
import { SimulationsModule } from '../simulations.module';

describe('SimulationsModule routes', () => {
  it('registers the simulation as an authenticated route', () => {
    expect(
      registeredRoutesOf(SimulationsModule).map(
        ({ controller, route, isPublic }) => [controller, route, isPublic],
      ),
    ).toEqual([['SimulationsController', 'POST /simulations', false]]);
  });
});
