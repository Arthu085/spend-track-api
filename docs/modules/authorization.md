# Authorization module

> Location: `src/modules/authorization/` · Rules: [security, authentication, and authorization](../conventions.md#security-authentication-and-authorization)
> · Related: [`users.md`](users.md), [`auth.md`](auth.md)

Owns the fixed Role/Ability catalog, the management of which abilities each role is granted, and the
`AbilitiesGuard` that enforces every route's `.ability(...)` requirements. Routes and payloads are in
Swagger; this document covers the rules behind them.

## Public API

- `index.ts`: `RoleEntity`, `RoleEnum`, `ROLE_REPOSITORY`/`RoleRepository`,
  `USER_ABILITY_REPOSITORY`/`UserAbilityRepository` (for `GET /users/me/abilities`), and
  `assertRolesResolved`, consumed by `users`.
- `presentation.ts`: `AbilitiesGuard` (bound globally by `auth`) and `RoleListResponseDto` (embedded
  in `users` responses).
- `persistence.ts`: `RoleOrmEntity`, `RoleMapper`, and the roles, abilities, and role-abilities
  seeders. `UserOrmEntity` imports `RoleOrmEntity` directly for `user_roles`.
- `authorization.module.ts`: `AuthorizationModule`.

The `Action` and `Subject` enums, the `AbilityPair` type, and `MissingAbilityError` live in the
shared kernel (`src/shared/domain/`): every module needs them for its `.ability(...)` calls, and the
shared exception filter reads the error, so they cannot belong to a business module.

## Enforcement

`AbilitiesGuard` passes routes without ability metadata. Otherwise it requires an authenticated actor
(`UnauthorizedError` without one) and **all** of the route's `(action, subject)` pairs. A denial is
`MissingAbilityError` (`403`) carrying only the pairs the caller lacks, which the error body exposes
as `requiredAbilities`. The localized `message` lists the same pairs (`authorization.required_ability`
formats each from its labels, for example "Required permissions: Read Role"), so any client can show
what grants access without reading the structured field.

- **Resolved from the database on every request, with no cache**, so revoking a role or grant takes
  effect immediately. A cache would be a deliberate future optimization.
- **Only active records grant anything.** An ability counts only when the user, the granting role,
  and the ability itself are all `ACTIVE` and not soft-deleted. An inactive or soft-deleted ability
  stays linked but authorizes nothing until it is restored, which only a direct database change can
  do.

## The catalog

Roles (`ADMIN`, `USER`) and abilities are fixed in code (`domain/catalog/ability-catalog.ts`) and
seeded. Only listing roles and abilities and replacing a role's grants are exposed; there is no
runtime create, update, or delete for roles or abilities. Role names are `RoleKey` codes, and their
display labels come from i18n at read time. `role_abilities` and `user_roles` are plain many-to-many
relations without attributes of their own, so neither has its own entity.

The ability catalog is the full `Action × Subject` cross-product, but not every pair guards a route:

- **In use:** all four `USER` pairs, `(READ, ROLE)` and `(UPDATE, ROLE)`, `(READ, ABILITY)`, all four
  pairs of `ACCOUNT`, `TRANSACTION`, `TRANSACTION_CATEGORY`, `CREDIT_CARD`, `INVESTMENT`, and
  `BUDGET`, `(CREATE, RECURRENCE)`, `(READ, RECURRENCE)`, `(UPDATE, RECURRENCE)`, and
  `(READ, DASHBOARD)`.
- **Reserved:** `(CREATE, ROLE)`, `(DELETE, ROLE)`, `(CREATE, ABILITY)`, `(UPDATE, ABILITY)`, and
  `(DELETE, ABILITY)`, the operations that are not manageable at runtime; `(DELETE, RECURRENCE)`,
  because a recurrence has no delete route and is ended instead; and `(CREATE, DASHBOARD)`,
  `(UPDATE, DASHBOARD)`, and `(DELETE, DASHBOARD)`, because the dashboard is read-only.

The financial subjects (`ACCOUNT`, `TRANSACTION`, `TRANSACTION_CATEGORY`, `RECURRENCE`,
`CREDIT_CARD`, `INVESTMENT`, `BUDGET`, `DASHBOARD`, listed in `FINANCIAL_SUBJECTS`) are required by
HTTP method, and unlike administrative CREATE routes, financial `POST` routes also require `READ`
([financial data ownership](../conventions.md#financial-data-ownership)). A financial ability only
gates access to the caller's own records: owner scoping still applies, so no grant, `ADMIN`'s
included, exposes another user's finances.

Reserved pairs are seeded, held by `ADMIN`, and grantable, but **authorize nothing** until a route
requires them. They are kept on purpose: the full cross-product keeps every enum-valid payload
matched to a catalog entry, removing a pair from existing databases needs a hand-written data
migration (seeders never delete), and a future route can use one without catalog or seed changes.
When a route starts or stops requiring a pair, move it between the two lists above.

## Listing order

`GET /roles` accepts optional `sortBy` (`role`, `status`, `createdAt`) and `sortOrder` (`ASC`,
`DESC`). An explicit field defaults to ascending order; a direction without a field leaves the
existing database order unchanged. Explicit sorting uses internal id descending to break ties and
keeps each role's abilities populated. `role` sorts the stored role code and `status` the stored
status, rather than their translated labels. Invalid or repeated sorting parameters receive a
localized validation error (`400`).

## Replacing a role's grants

`PATCH /roles/:uuid/abilities` **replaces** the grant set; it never merges.

- **Check order:** not found → inactive role → `ADMIN` immutable → pair resolution → ability active →
  persist. An inactive `ADMIN` role is therefore `InactiveRoleError`, not
  `AdminRoleAbilitiesImmutableError`; tests assert the order.
- **Unresolvable or inactive abilities.** A pair whose ability is soft-deleted is
  `UnknownAbilityError` (`422`); an inactive one is `InactiveAbilityError` (`409`). Responses do not
  expose ability status, so echoing a role's grants back fails while one of them is inactive; dropping
  that pair succeeds and unlinks it.
- **An empty `abilities: []` is valid** and revokes every grant, so the DTO deliberately has no
  `@ArrayNotEmpty()`.
- **Duplicate pairs are a `400`** (`@ArrayUnique`, `validation.ARRAY_UNIQUE`); the use-case also
  de-duplicates for direct callers.
- **`UnknownAbilityError` is nearly unreachable over HTTP.** `subject` is enum-validated and the
  catalog is the full cross-product, so only a soft-deleted ability triggers it. It stays because it
  becomes reachable as soon as the catalog stops being the full cross-product.

Two `403`s are easily confused: `AdminRoleAbilitiesImmutableError` is a rule about the **target**
(the `ADMIN` grant set is fixed whoever calls), while `MissingAbilityError` is about the **caller**.
Only the latter carries `requiredAbilities`.

## Presentation details

- `actionLabel` comes from the shared `enums.json` (`Action` is shared-kernel vocabulary, like
  `RecordStatus`), while `subjectLabel` and role labels come from this module's locale file.
- `AbilityResponseDto` is the single-DTO exemption from the list/detail pair: abilities expose no
  extra detail fields and have no single-resource route.

## Seeds

`AbilitiesSeeder` → `RolesSeeder` → `RoleAbilitiesSeeder` run in that order inside the single seed
transaction and throw when a prerequisite is missing. They are idempotent and **non-destructive**:
they insert what is missing and never delete or reset a grant, so runtime changes survive every
re-seed, including the Compose `api` start.

Default grants (`ROLE_ABILITY_GRANTS`): `ADMIN` gets the full catalog, `USER` `(READ, USER)` and all
four actions on every financial subject (32 pairs).

- **`RolesSeeder` applies a role's defaults only when it creates the role.** Existing roles, including
  ones whose grants were edited or emptied, are left untouched, so a changed default for a non-`ADMIN`
  role reaches only fresh databases through the seeds.
- **A changed default for an existing non-`ADMIN` role is delivered once by a data migration.** Seeds
  keep no history and run on every deployment, so a seeder that granted defaults to existing roles
  would re-add a grant an administrator revoked. A migration is recorded in `migrations` and runs
  exactly once per database: it inserts the new abilities if missing and grants them to the role if
  the role exists, skipping inactive or deleted abilities, and a later revocation is never undone. It
  lists its pairs literally instead of importing the catalog, which keeps changing. On a fresh
  database the role does not exist yet, the grant is a no-op, and `RolesSeeder` creates the role with
  the new defaults. `ADMIN` is left to `RoleAbilitiesSeeder`. Example:
  `1796999542279-grant-financial-abilities-to-user-role.ts` granted the financial abilities to `USER`;
  its `down()` deletes those abilities, which also removes their grants.
- **New subjects need a usable enum.** The generated migration adds `Subject` values with
  `ALTER TYPE ... ADD VALUE`, and PostgreSQL rejects a value added that way until its transaction
  commits, while every pending migration shares one transaction. A data migration that inserts
  abilities for new subjects therefore first recreates `abilities_subject_enum` with the same values,
  which leaves the schema unchanged.
- **`RoleAbilitiesSeeder` tops up `ADMIN`** with any catalog ability it lacks. Because `ADMIN`'s
  grants cannot change at runtime, this is how a new catalog ability reaches `ADMIN` in an existing
  database.
- Both skip inactive abilities. `ADMIN` receives a reactivated ability on the next seed; other roles
  created while it was inactive need it granted through the endpoint.

## Configuration

None.
