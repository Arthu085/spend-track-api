# Preferences module

> Location: `src/modules/preferences/` · Rules: [financial data ownership](../conventions.md#financial-data-ownership)
> · Related: [`dashboard.md`](dashboard.md)

Per-user financial preferences in `user_preferences`, one row per user. Routes and payloads are in
Swagger; this document covers the rules behind them.

## Public API

- `index.ts`: `SpendingPerspective`, `DefaultMonth`, `AvailableBalanceMode`, `isolatesMonth`,
  `resolveUserPreferences`, `UserPreferences`, and
  `USER_PREFERENCES_REPOSITORY`/`UserPreferencesRepository`, consumed by `dashboard` and
  `recurrences` (saving plans).
- `presentation.ts`: `spendingPerspectiveLabel`, used by the dashboard response.
- `preferences.module.ts`: `PreferencesModule`.

## Rules

- **Always the caller's own.** `GET /preferences` and `PATCH /preferences` need authentication but
  no ability and read the owner from the session; there is no route to another user's preferences.
- **Defaults without a row.** Until a user saves, reads return `PURCHASE_DATE`, `CURRENT`,
  `CUMULATIVE`, and an empty `collapsedDashboardCards` with a null `updatedAt` (`resolveUserPreferences`); nothing is
  written on read.
- **Partial update, upsert.** Omitted fields keep their value; the first save inserts the row and
  later saves update it (`ON CONFLICT (user_id)`), so concurrent saves never create a second row.
- **`spendingPerspective`** chooses whether a credit card purchase counts in the month of its purchase
  date or of its invoice. It only changes how months are grouped; stored dates never change. The
  dashboard can override it per request.
- **`defaultMonth`** is the month the dashboard opens on without an explicit month: the current or
  the next one.
- **`availableBalanceMode`** decides what a future month's available balance starts from.
  `CUMULATIVE` carries over what earlier months leave, as a projection of the account balance.
  `MONTHLY` leaves that out (`isolatesMonth`), so a future month shows only its own income, expenses,
  contributions, and card obligations. The current and past months always start from the real
  balance. It applies to the dashboard's `balances.available` and to the saving plans' surplus
  ([`dashboard.md`](dashboard.md#figures), [`recurrences.md`](recurrences.md#saving-plans)).
- **`collapsedDashboardCards`** lists the dashboard cards (`DashboardCard`) that start collapsed,
  showing only their title; every other card starts visible. A sent list replaces the stored one
  (an empty list makes every card start visible), must not repeat a card, and is stored and returned
  in `DashboardCard` order. It is only the client's initial state; the dashboard response is the
  same either way.

## Configuration

None.
