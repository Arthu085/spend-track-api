# Transaction categories module

> Location: `src/modules/transaction-categories/` · Rules: [financial data ownership](../conventions.md#financial-data-ownership)
> and [HTTP](../conventions.md#http)

Income and expense categories in `transaction_categories`: a fixed global catalog shared by every user and
personal categories that belong to one user. Routes and payloads are in Swagger; this document
covers the rules behind them.

## Public API

- `index.ts`: `TransactionCategoryEntity`, `TransactionCategoryKind`,
  `TRANSACTION_CATEGORY_REPOSITORY`/`TransactionCategoryRepository`,
  `findVisibleTransactionCategory`, `TransactionCategoryNotFoundError`,
  `InactiveTransactionCategoryError`, and `transactionCategoryName`, the localized name used by the
  transactions, credit card, recurrence, and dashboard responses and reports, consumed by
  `transactions` and `dashboard`.
- `persistence.ts`: `GlobalTransactionCategoriesSeeder`, run by `src/core/database/seeds`, plus
  `TransactionCategoryOrmEntity` and `TransactionCategoryMapper`, used by the transactions
  repository.
- `transaction-categories.module.ts`: `TransactionCategoriesModule`.

## Scope and visibility

- A category is **global** when `user_id` is null and **personal** otherwise. The check constraint
  `chk_transaction_categories_scope` ties scope to the catalog `code`: global rows always have one, personal rows
  never do.
- Every user sees the global catalog plus their own personal categories. Another user's personal
  category is a `404` (`TransactionCategoryNotFoundError`), including for admins, because lookups apply the
  visibility rule in the query.
- Every route requires abilities on `TRANSACTION_CATEGORY` by HTTP method (the
  [financial ability rule](../conventions.md#financial-data-ownership)), listing the global catalog included. No ability or role widens
  the visibility rule.
- `GET /transaction-categories` is paginated like every list (`page`, `limit`), defaults to `ACTIVE`, and orders
  by kind, then stored name.

## Editing rules

- Users create, rename, recolor, deactivate, reactivate, and delete only their personal categories.
- **Global categories are read-only for everyone**, admins included: `PATCH`, the status toggle, and
  `DELETE` answer `GlobalTransactionCategoryReadOnlyError` (`403`). There is no API to manage the catalog.
- `kind` (`INCOME`/`EXPENSE`) is fixed at creation, so records that use a category always match its
  type.
- Deactivating (`PUT /transaction-categories/:uuid/status`) removes a category from the default `ACTIVE` list
  while records that use it keep it. `DELETE /transaction-categories/:uuid` soft-deletes a personal category,
  removing it from every list and from new transactions. Deleting stays allowed when transactions use
  the category: they load it including soft-deleted rows and keep showing it, so history is
  preserved. `GET` and `PATCH` reject an inactive
  category with `InactiveTransactionCategoryError` (`409`).
- Names are not unique; `color` is an optional `#RRGGBB` value.

## Global catalog

`GLOBAL_TRANSACTION_CATEGORIES` (`domain/catalog/global-transaction-categories.ts`) defines each global category's stable
`code`, kind, English fallback name, and color. Responses name global categories through
`transaction_categories.global.<code>` in the request language and fall back to the stored name; personal
categories use their stored name. Lists are ordered by kind and stored name, so clients sort
localized names themselves.

## Listing order

`GET /transaction-categories` accepts optional `sortBy` (`name`, `scope`, `status`) and `sortOrder`
(`ASC`, `DESC`). An explicit field defaults to ascending order; a direction without a field leaves
the default order (kind, then stored name) unchanged. Explicit sorting uses internal id descending to
break ties before pagination. `name` sorts the stored (English fallback) name of global categories,
not the localized response name. `scope` sorts by owner: ascending puts `GLOBAL` categories first,
descending puts `PERSONAL` ones first. Invalid or repeated sorting parameters receive a localized
validation error (`400`).

`GlobalTransactionCategoriesSeeder` inserts each missing code and never updates or deletes a row, soft-deleted
rows included, so a changed definition reaches only fresh databases.

## Name filter

`GET /transaction-categories` accepts an optional `name` (trimmed, up to the category name length; blank
means no filter) matched against the names the response shows. It composes with `kind`, `scope`,
`status`, sorting, and pagination, and `meta.total` counts only matches:

- Personal categories match a case-insensitive partial `ILIKE` on the stored name, like the other
  list filters. It is accent-sensitive, because PostgreSQL has no `unaccent` extension enabled here.
- Global categories match when their name in the request language contains the term, ignoring case
  and accents. `ListTransactionCategoriesUseCase` loads the global catalog (`findAllGlobal`), names
  each row through a `TransactionCategoryNameLocalizer` (`application/ports/`), and passes the
  matching ids to the repository, which filters with
  `(personal AND name ILIKE term) OR (global AND id IN matches)`. The controller supplies the
  localizer as `transactionCategoryName` bound to the request translator, the same function the
  response uses, so the application layer stays free of presentation code.

## Configuration

None.
