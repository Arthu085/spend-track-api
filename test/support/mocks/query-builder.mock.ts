import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

export interface QueryBuilderMock<T extends ObjectLiteral> {
  qb: SelectQueryBuilder<T>;
  orderBy: jest.Mock;
  addOrderBy: jest.Mock;
}

// Every builder method chains, so list queries run without a database; only
// the ordering calls are recorded and the result is always an empty page.
export function mockQueryBuilder<
  T extends ObjectLiteral,
>(): QueryBuilderMock<T> {
  const orderBy = jest.fn();
  const addOrderBy = jest.fn();
  const recorded: Record<string, jest.Mock> = { orderBy, addOrderBy };

  const qb: SelectQueryBuilder<T> = new Proxy(
    {},
    {
      get: (_target, property) => {
        if (property === 'then') {
          return undefined;
        }

        if (property === 'getManyAndCount') {
          return () => Promise.resolve([[], 0]);
        }

        return (...args: unknown[]) => {
          if (typeof property === 'string' && property in recorded) {
            recorded[property](...args);
          }

          return qb;
        };
      },
    },
  ) as SelectQueryBuilder<T>;

  return { qb, orderBy, addOrderBy };
}
