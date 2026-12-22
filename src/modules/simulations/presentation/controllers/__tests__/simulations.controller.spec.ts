import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuthenticatedUser } from '@shared/presentation/http';
import { mockOf } from '@test/support/mocks/mock-of';
import type { SimulateMonthsUseCase } from '../../../application/use-cases/simulate-months.use-case';
import { SimulatedItemType } from '../../../domain/enums/simulated-item-type.enum';
import {
  SIMULATION_MAX_ITEMS,
  SimulateMonthsDto,
} from '../../dto/input/simulate-months.dto';
import { SimulationsController } from '../simulations.controller';

const CARD_UUID = '7f3c1c1e-52c9-4d5c-8a39-0f3f7a0f2d11';

const purchase = {
  type: 'CARD_PURCHASE',
  description: 'Notebook',
  amount: '3600.00',
  startDate: '2027-01-10',
  creditCardUuid: CARD_UUID,
  installmentCount: 12,
};

const expense = {
  type: 'EXPENSE',
  description: 'Gym',
  amount: '120.00',
  startDate: '2027-01-10',
  frequency: 'MONTHLY',
};

const bodyOf = (...items: object[]) =>
  plainToInstance(SimulateMonthsDto, { items });

const isValid = async (...items: object[]) =>
  (await validate(bodyOf(...items))).length === 0;

describe('SimulationsController', () => {
  it('sends the items of the caller and serializes decimal amounts', async () => {
    const figures = {
      opening: 100000,
      income: 0,
      expenses: 0,
      creditCards: 30000,
      investments: 0,
      transfers: 0,
      result: -30000,
      closing: 70000,
    };

    const execute = jest.fn().mockResolvedValue({
      today: '2026-12-22',
      months: [
        {
          month: '2027-01-01',
          baseline: { ...figures, creditCards: 0, result: 0, closing: 100000 },
          simulated: figures,
          entries: [
            {
              type: SimulatedItemType.CARD_PURCHASE,
              description: 'Notebook',
              amount: 30000,
              occurrences: 1,
              installment: { number: 1, count: 15 },
            },
          ],
        },
      ],
      remainingInstallments: [
        { description: 'Notebook', installments: 3, amount: 90000 },
      ],
    });

    const response = await new SimulationsController(
      mockOf<SimulateMonthsUseCase>({ execute }),
    ).simulate(bodyOf(purchase, expense), { id: 41 } as AuthenticatedUser);

    expect(execute).toHaveBeenCalledWith({
      ownerId: 41,
      items: [
        {
          type: 'CARD_PURCHASE',
          description: 'Notebook',
          amount: 360000,
          startDate: '2027-01-10',
          endDate: null,
          frequency: null,
          creditCardUuid: CARD_UUID,
          installmentCount: 12,
        },
        {
          type: 'EXPENSE',
          description: 'Gym',
          amount: 12000,
          startDate: '2027-01-10',
          endDate: null,
          frequency: 'MONTHLY',
          creditCardUuid: null,
          installmentCount: 1,
        },
      ],
    });
    expect(response.months[0]).toMatchObject({
      baseline: { closing: '1000.00' },
      simulated: { creditCards: '300.00', result: '-300.00' },
      entries: [{ amount: '300.00', installment: { number: 1, count: 15 } }],
    });
    expect(response.remainingInstallments).toEqual([
      { description: 'Notebook', installments: 3, amount: '900.00' },
    ]);
  });

  it('accepts an empty simulation and every kind of item', async () => {
    await expect(isValid()).resolves.toBe(true);
    await expect(
      isValid(
        purchase,
        expense,
        { ...expense, creditCardUuid: CARD_UUID, endDate: '2027-06-10' },
        { ...expense, type: 'INCOME', frequency: undefined },
        { ...expense, type: 'INVESTMENT', frequency: null },
      ),
    ).resolves.toBe(true);
  });

  it.each([
    ['a purchase without a card', { ...purchase, creditCardUuid: undefined }],
    ['a repeated purchase', { ...purchase, frequency: 'MONTHLY' }],
    ['too many installments', { ...purchase, installmentCount: 49 }],
    ['installments on an expense', { ...expense, installmentCount: 2 }],
    [
      'income on a card',
      { ...expense, type: 'INCOME', creditCardUuid: CARD_UUID },
    ],
    ['an end before the start', { ...expense, endDate: '2027-01-09' }],
    [
      'an end without a frequency',
      { ...expense, frequency: undefined, endDate: '2027-06-10' },
    ],
    ['a zero amount', { ...expense, amount: '0.00' }],
  ])('rejects %s', async (_, invalid) => {
    await expect(isValid(invalid)).resolves.toBe(false);
  });

  it('limits the number of items', async () => {
    await expect(
      isValid(
        ...Array.from({ length: SIMULATION_MAX_ITEMS + 1 }, () => expense),
      ),
    ).resolves.toBe(false);
  });
});
