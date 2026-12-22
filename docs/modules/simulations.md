# Simulations module

> Location: `src/modules/simulations/` · Rules: [financial data ownership](../conventions.md#financial-data-ownership)
> · Related: [`dashboard.md`](dashboard.md), [`recurrences.md`](recurrences.md),
> [`credit-cards.md`](credit-cards.md)

`POST /simulations` compares the coming months with and without hypothetical items, so the user can
weigh a purchase, recurring entry, or investment before registering it. It owns no table and stores
nothing: every request sends the whole list of items. Routes and payloads are in Swagger; this
document covers the rules behind them.

## Access

The route requires only `READ` on `DASHBOARD`. It is a `POST` because it takes a list of items, but
it writes nothing and returns figures the dashboard already shows, so it is the one exception to the
[abilities by HTTP method](../conventions.md#financial-data-ownership). Every figure comes from the
caller's own records, and a card in an item resolves through the owner-scoped lookup: a foreign card
is a `404` and an archived one a `409`.

## Months

- `months` holds the current month and the 12 after it (`GENERATION_HORIZON_MONTHS`). Recurrences are
  only generated that far ([`recurrences.md`](recurrences.md#occurrences)), so later months would
  look better than they are.
- `baseline` is the month with registered records only; `simulated` adds the items. `entries` lists
  the items that fall in the month, with one line per item.
- `opening` is the sum of the active accounts' actual balances in the current month and the previous
  `closing` afterward. `result` is what the month alone leaves:
  `income - expenses - creditCards - investments + transfers`. `closing` is `opening + result`.
- The current month holds only what is still planned, because completed records are already in
  `opening`. Overdue planned records, unpaid invoices, and unconfirmed card charges of earlier
  months count in it too, since they are still expected.
- `income`, `expenses`, and `investments` (contributions minus withdrawals) are planned records on
  active accounts. `creditCards` is the outstanding amount of the invoices due in the month plus the
  planned recurring charges expected on them. `transfers` is only non-zero when a planned transfer
  has an inactive account on one side.
- `baseline.closing` therefore equals the dashboard's cumulative `balances.available` for the month,
  and `baseline.result` equals it in the isolated month mode
  ([`dashboard.md`](dashboard.md#figures)). `test/e2e/simulations.e2e-spec.ts` checks the first, and
  checks that registering the simulated items produces the simulated figures.

## Items

- At most 10 items per request, and an empty list returns the baseline alone. An item cannot start
  before the current month (`SimulatedItemBeforeCurrentMonthError`, `422`).
- `EXPENSE`, `INCOME`, and `INVESTMENT` happen once on `startDate`, or repeat with `frequency` until
  `endDate`, on the same dates a recurrence would generate (`scheduleDates`). They need no account,
  category, or investment, because the figures sum every active account.
- An `EXPENSE` with `creditCardUuid` counts in the month of the invoice each date goes to, like a
  planned recurring charge.
- `CARD_PURCHASE` is split into installments with the rules of a registered purchase
  ([`credit-cards.md`](credit-cards.md#purchases-and-installments)). Its installments are added to the
  card's invoices before the statements are computed (`forOwnerWithCharges`), so credit left on
  the card reduces them as it would after registering.
- `remainingInstallments` reports, per purchase, the installments billed after the last month.

## Configuration

None.
