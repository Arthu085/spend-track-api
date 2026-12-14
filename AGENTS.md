# Spend Track API

REST API for Spend Track, a personal financial organization system.

NestJS 11: TypeScript, TypeORM, PostgreSQL, JWT cookies, nestjs-i18n, Jest, npm.

## Read before changing code

Always read [`docs/conventions.md`](docs/conventions.md). Then read what matches the area you change:

| Area | Document |
| --- | --- |
| `src/modules/<name>/` | `docs/modules/<name>.md`, the document named after the module folder (for example, `src/modules/auth/` → [`docs/modules/auth.md`](docs/modules/auth.md)) |
| `src/core/`, `src/shared/`, `src/main.ts`, `src/app.module.ts` | [`docs/core.md`](docs/core.md) |
| `Dockerfile`, `docker-compose.yml`, `.github/`, `scripts/`, `.env.example`, migrations, seeds | [`docs/infrastructure.md`](docs/infrastructure.md) |
| Purpose, module responsibilities, seeded data | [`docs/PROJECT.md`](docs/PROJECT.md) |

## Hard rules

- Layers: presentation → application → domain; controllers call use-cases only; explicit DTOs.
- Routes use the `endpoint()` builder; controllers are grouped by functional responsibility, not
  access level.
- Schema changes need `npm run migration:generate`; never edit generated migrations.
- New env vars go in `.env.example` and `env.validation.ts`; never commit `.env`.
- Every permission denial states the permissions or role that grant access; see
  [Security, authentication, and authorization](docs/conventions.md#security-authentication-and-authorization).
- Update invalidated docs, translations (`pt-BR` + `en`), and Swagger in the same change.

## Gate

Choose local validation based on the files and behavior affected:

- Documentation-only changes (`README.md`, `docs/`, `AGENTS.md`) that do not affect runtime behavior,
  builds, dependencies, or executable configuration do not require application lint, type checking,
  tests, or builds. Review the changed text, relevant links and examples, run `git diff --check`,
  and run existing documentation checks only when applicable, scoped to the changed files.
- For code or configuration changes, run the relevant existing checks and focused tests. Run the
  full gate below for broad or cross-cutting changes, uncertain impact, or an explicit requirement.
- Report which checks ran and why others were skipped. CI continues to run its configured checks.

Full gate:

```sh
npm run lint:check && npm run typecheck && npm run test:cov && npm run test:integration && npm run test:e2e && npm run build
```
