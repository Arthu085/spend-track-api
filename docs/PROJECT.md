# Project context

What this API does, which modules it has, and the data it seeds. Engineering rules are in
[`conventions.md`](conventions.md); configuration and operations in
[`infrastructure.md`](infrastructure.md).

## Purpose

The REST API of Spend Track, a personal financial organization system, consumed by the
[spend-track-client](https://github.com/Arthu085/spend-track-client) web application. It provides
authentication with cookie-based sessions, user and role management with administrator safeguards,
ability-based authorization, request auditing, and transactional email delivery (email confirmation, password reset, and account notifications).
On top of it, each user manages their own finances: accounts, global and personal transaction categories,
financial preferences, transactions, credit cards with invoices and installments, recurring income, expenses, and card charges, monthly budgets, investments, reserves, and savings goals, a monthly dashboard, and simulations of the coming months. Financial data is private to its owner, administrators
included ([financial data ownership](conventions.md#financial-data-ownership)).

## Stack

- **NestJS 11** REST API on Express with a DDD-modular architecture; TypeScript, npm.
- **PostgreSQL** through **TypeORM**, schema managed by migrations only.
- Cookie-based JWT authentication with session-bound CSRF tokens; Roles + Abilities authorization.
- nestjs-i18n (`pt-BR` default, `en`), Pino logging, Helmet, CORS allowlist, rate limiting (in
  memory or shared in Redis), `@nestjs/schedule`, Nodemailer SMTP, liveness and readiness probes.
- Jest unit, integration, and e2e tests (Testcontainers); ESLint and Prettier; GitHub Actions CI.
- A multi-stage `Dockerfile` (`dev` and `prod` targets) and a development Compose stack.

## Modules

| Module                                                        | Responsibility                                                                                                                                                               | HTTP routes |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| [`auth`](modules/auth.md)                                     | Login, refresh, logout, password recovery, CSRF token issuance; binds the global CSRF, JWT, and ability guards                                                               | Yes         |
| [`users`](modules/users.md)                                   | User management, role assignment, admin protection and change approvals, self-service profile and password change, email confirmation, PDF user report                       | Yes         |
| [`authorization`](modules/authorization.md)                   | Fixed Role/Ability catalog, role grant management, and the `AbilitiesGuard`                                                                                                  | Yes         |
| [`audit`](modules/audit.md)                                   | Append-only trail of HTTP requests on opted-in routes                                                                                                                        | No          |
| [`email-quota`](modules/email-quota.md)                       | Per-recipient, per-type, per-UTC-day send cap; fails closed                                                                                                                  | No          |
| [`email-outbox`](modules/email-outbox.md)                     | Durable PostgreSQL outbox and in-process worker that delivers transactional emails with retries                                                                              | No          |
| [`preferences`](modules/preferences.md)                       | Per-user financial preferences: spending perspective, dashboard default month, and collapsed dashboard cards                                                                 | Yes         |
| [`accounts`](modules/accounts.md)                             | Per-user financial accounts with opening balances, active/inactive status, and one default account, PDF report                                                               | Yes         |
| [`transaction-categories`](modules/transaction-categories.md) | Read-only global transaction category catalog plus per-user personal ones                                                                                                    | Yes         |
| [`transactions`](modules/transactions.md)                     | Per-user planned and completed income, expenses, and transfers between own accounts; feeds account balances, PDF report                                                      | Yes         |
| [`credit-cards`](modules/credit-cards.md)                     | Per-user credit cards, invoice cycles, installment purchases, refunds, and invoice payments from accounts, PDF card and purchase reports                                     | Yes         |
| [`recurrences`](modules/recurrences.md)                       | Per-user recurring income, expenses, card charges, and investment contributions, projected as planned occurrences and confirmed one by one; monthly saving plans, PDF report | Yes         |
| [`budgets`](modules/budgets.md)                               | Per-user monthly budgets: an overall spending limit and optional category limits per month                                                                                   | Yes         |
| [`investments`](modules/investments.md)                       | Per-user investments, reserves, and goals with one-time, mandatory, and additional contributions, withdrawals, and manual valuations, PDF report                             | Yes         |
| [`dashboard`](modules/dashboard.md)                           | Monthly financial summary computed from the caller's own records                                                                                                             | Yes         |
| [`simulations`](modules/simulations.md)                       | Projection of the coming months with and without hypothetical items, storing nothing                                                                                         | Yes         |

There is no self-registration: users are created by an administrator or by the seed.

## Seeded data

`npm run seed` (and `seed:prod`) provisions:

- the roles `ADMIN` and `USER`;
- the full ability catalog, with `ADMIN` granted every ability and `USER` granted `(READ, USER)` and
  every action on each financial subject;
- one confirmed administrator from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`, skipped in production
  unless `SEED_ADMIN_ENABLED=true`;
- the global transaction category catalog (11 expense and 5 income categories), see
  [`modules/transaction-categories.md`](modules/transaction-categories.md#global-catalog).

Seeds are idempotent and never reset data changed at runtime. Catalog and grant rules are in
[`modules/authorization.md`](modules/authorization.md#seeds); the seed user in
[`modules/users.md`](modules/users.md#seed-user); how seeds run in
[`infrastructure.md`](infrastructure.md#migrations-and-seeds).
