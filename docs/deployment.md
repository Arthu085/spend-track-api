# First production deployment

A provider-independent guide for a first, small production deployment on a single host. It reuses
the `prod` Docker target and the compiled migration and seed commands described in
[`infrastructure.md`](infrastructure.md). The repository's `docker-compose.yml` is for development:
it mounts the source, runs the watcher, and publishes the database. Do not run it in production.

## Services and connections

Start with one API instance and one frontend origin, for example `https://app.example.com`:

| Service | Connections and storage |
| --- | --- |
| HTTPS reverse proxy and static server | Public ports 80/443; redirects HTTP to HTTPS, serves the frontend's `dist/`, forwards `/api/` unchanged to the private API |
| API `prod` image | Private port 3000; connects to PostgreSQL and the SMTP provider; logs JSON to stdout |
| PostgreSQL 16 | Private port 5432; persistent disk or Docker named volume at `/var/lib/postgresql/data`; scheduled off-host backups |
| SMTP provider | Outbound SMTP from the API; verified sender domain and provider credentials |

The browser reaches the frontend and the API through the same HTTPS origin, the same-origin shape in
[deployment shapes](modules/auth.md#deployment-shapes). Host-only `Secure` cookies with
`SameSite=Lax` stay first-party, so no third-party cookie support is needed. Build the frontend with
`VITE_API_URL=https://app.example.com`, without `/api`: its HTTP client adds the prefix. The
[frontend deployment guide](https://github.com/Arthu085/spend-track-client/blob/main/docs/deployment.md)
covers static serving, client-side routing fallback, asset caching, and PWA verification.

One host is enough to start. A managed database also works with the
[managed PostgreSQL settings](infrastructure.md#managed-postgresql), including certificate-verified
TLS. Leave `THROTTLE_REDIS_URL` unset for one API instance; in-memory rate limits reset on restart.
Add [shared Redis](infrastructure.md#shared-rate-limiting-with-redis) before running more than one
instance.

## Prepare the host

1. **Host and DNS.** Choose a host with Docker, persistent storage, and enough memory for PostgreSQL
   and the API. Point the domain's DNS at the proxy and expose only HTTPS, its HTTP redirect and
   certificate challenge, and restricted operator access.
2. **HTTPS.** Configure a certificate with automatic renewal at the reverse proxy or hosting ingress,
   and check HTTPS before the first sign-in: production cookies require it. Make the proxy overwrite
   incoming `X-Forwarded-For`, `X-Forwarded-Proto`, and `X-Forwarded-Host` with values it sets. With
   exactly one proxy and no direct public access to the API, set `TRUST_PROXY=1`; re-evaluate it
   when a CDN or another proxy is added ([Reverse proxy and client IP](infrastructure.md#reverse-proxy-and-client-ip)).
3. **Persistent database storage.** Keep PostgreSQL data on a named volume or persistent disk and
   reuse it for every container replacement; removing a container must not remove its data. Never
   run `docker compose down -v`, `docker volume prune`, or an empty replacement volume against
   production. A volume is not a backup, and a managed database needs an explicit backup policy too.
4. **SMTP.** Verify the sender and publish the provider's DNS records (SPF, DKIM, and DMARC where
   supported). Prefer port 465 with `MAIL_SECURE=true`, which uses TLS from the start of the
   connection. Port 587 uses `MAIL_SECURE=false` and upgrades with STARTTLS only when the server
   advertises it; the API's transport does not require that upgrade, so confirm the provider always
   offers it before choosing 587.

### Self-hosted PostgreSQL

Keep the database on a private Docker network. The examples below use the network `spend-track`, the
container `spend-track-postgres`, the volume `spend-track-postgres-data`, and the role and database
`spend_track`. Create a
PostgreSQL-only env file outside every checkout, with mode `600`, holding a unique bootstrap
password (`POSTGRES_USER=postgres`, `POSTGRES_DB=postgres`, `POSTGRES_PASSWORD=<generated value>`),
then provision once:

```sh
docker network create spend-track
docker volume create spend-track-postgres-data
docker run -d --name spend-track-postgres --restart unless-stopped \
  --network spend-track --env-file /srv/spend-track/postgres.env \
  --mount type=volume,src=spend-track-postgres-data,dst=/var/lib/postgresql/data \
  postgres:16-alpine
docker exec spend-track-postgres pg_isready -U postgres -d postgres
docker exec -it spend-track-postgres createuser -U postgres --pwprompt spend_track
docker exec spend-track-postgres createdb -U postgres --owner=spend_track spend_track
```

`createuser` creates a login role without superuser, role-creation, or database-creation
privileges. Enter a separately generated password at its prompt and use it as the API's
`DB_PASSWORD`. The `spend_track` role owns the application database, so migrations can create its schema;
the bootstrap superuser credentials never enter the API's environment. The production image smoke
test runs migrations and seeds as such a role ([CI](infrastructure.md#ci)).

The database publishes no host port. Pin a tested PostgreSQL image digest for the real host.

## Runtime environment

Create `/srv/spend-track/production.env` outside every checkout with mode `600`, or use the host's secret
manager. Start from an empty file rather than a copy of `.env.example`, whose development secrets
and admin credentials are rejected in production. Docker reads `--env-file` values literally, so do
not quote `APP_NAME` or `MAIL_FROM`. Replace every example host, address, and secret:

```dotenv
NODE_ENV=production
APP_NAME=Spend Track
PORT=3000
APP_WEB_URL=https://app.example.com
CORS_ORIGINS=https://app.example.com
TRUST_PROXY=1
DB_HOST=spend-track-postgres
DB_PORT=5432
DB_USER=spend_track
DB_PASSWORD=<generated password of the spend_track role>
DB_NAME=spend_track
DB_SSL=false
DB_POOL_MAX=10
DB_STATEMENT_TIMEOUT_MS=30000
JWT_ACCESS_SECRET=<independent random secret>
JWT_REFRESH_SECRET=<independent random secret>
COOKIE_SECRET=<independent random secret>
COOKIE_SECURE=true
COOKIE_SAMESITE=lax
COOKIE_DOMAIN=
MAIL_TRANSPORT=smtp
MAIL_HOST=<provider SMTP host>
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=<provider user>
MAIL_PASSWORD=<provider password>
MAIL_FROM=Spend Track <no-reply@your-domain.com>
LOG_PRETTY=false
EMAIL_OUTBOX_WORKER_ENABLED=true
```

- Generate each signing secret independently with `openssl rand -base64 48` and keep the values
  across restarts and updates; changing one signs every user out.
- Leave `SEED_ADMIN_*` out of this file.
- `DB_SSL=false` fits only the private same-host database; an external database uses verified TLS.
- Keep `CORS_ORIGINS` an exact origin without a trailing slash or wildcard.
- Never put database, SMTP, or signing secrets in frontend variables or Docker build arguments, and
  never disable CSRF or secure cookies to troubleshoot hosting.

[Configuration](infrastructure.md#configuration) and
[Production values](infrastructure.md#production-values) define every other variable and the boot
validation rules.

## First release

Build from the reviewed commit and tag the image with it; keep that tag for updates and rollback.
Then run migrations and seeds as one-off containers on the private network:

```sh
TAG="$(git rev-parse --short HEAD)"
API_IMAGE="spend-track-api:$TAG"
docker build --target prod -t "$API_IMAGE" .
docker run --rm --network spend-track --env-file /srv/spend-track/production.env \
  "$API_IMAGE" npm run migration:run:prod
docker run --rm --network spend-track --env-file /srv/spend-track/production.env \
  "$API_IMAGE" npm run seed:prod
```

Stop at the first failing command. Run migrations from one place only; nothing coordinates
concurrent runs. Seeds create the roles, the ability catalog, and the global transaction category
catalog ([seeded data](PROJECT.md#seeded-data)). Create the first administrator as described in
[Initial administrator](infrastructure.md#initial-administrator), adding `--network spend-track` and
`"$API_IMAGE"` to that one-off `docker run`, so no administrator credential stays in the API's
environment.

Start the API with a restart policy on the same network. This example assumes the proxy runs on the
Docker host; a containerized proxy joins the `spend-track` network and targets `api:3000` instead, with no
published API port:

```sh
docker run -d --name api --restart unless-stopped --stop-timeout 30 \
  --network spend-track --env-file /srv/spend-track/production.env \
  -p 127.0.0.1:3000:3000 "$API_IMAGE"
curl --fail http://127.0.0.1:3000/api/health/live
curl --fail http://127.0.0.1:3000/api/health/ready
```

Point the proxy at `127.0.0.1:3000` with the `/api` prefix preserved. Do not cache API responses,
authentication headers, or cookies. Expose the [health probes](infrastructure.md#health-probes) only
to operators and hosting checks, not through the public proxy. Docker's restart policy restarts
exited processes, not containers that are merely `unhealthy`, so monitor both probes.

### Browser verification

Build the frontend with its production variables and publish its complete `dist/` through the
proxy. Readiness checks neither SMTP nor browser authentication, so in a real HTTPS browser verify:

- sign-in, a refresh after the access token expires, and sign-out;
- a reload on a nested frontend route;
- the dashboard and an account list for the signed-in user;
- a password-reset email whose link uses the production domain;
- in the network panel: `Secure`, `HttpOnly` auth cookies with `SameSite=Lax`, and successful
  CSRF-protected mutations.

## Backups and restore rehearsal

Schedule at least daily encrypted off-host backups, plus one before every release with migrations.
Choose retention and the acceptable data-loss window explicitly, and alert on failed or missing
backups. A dump kept only on the same host does not survive host or disk loss. Back up runtime
secrets and proxy configuration separately through a secure store.

For the self-hosted example, create a consistent custom-format dump and restore it into a separate,
empty database. Never restore over the live database:

```sh
umask 077
mkdir -p /srv/spend-track/backups
BACKUP="/srv/spend-track/backups/spend-track-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker exec spend-track-postgres pg_dump -U spend_track -d spend_track --format=custom > "$BACKUP"
test -s "$BACKUP"
docker exec spend-track-postgres createdb -U postgres --owner=spend_track --template=template0 spend_track_restore_check
docker exec -i spend-track-postgres pg_restore -U spend_track -d spend_track_restore_check \
  --exit-on-error --no-owner --no-privileges < "$BACKUP"
docker exec spend-track-postgres psql -U spend_track -d spend_track_restore_check \
  -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM migrations;'
```

Keep the rehearsal database away from the running API, confirm the expected schema and records, and
then drop only that database. Encrypt the dump, copy it off-host, verify the copy, and periodically
rehearse a full recovery on an isolated host. Managed databases use the provider's
restore-to-new-database procedure. `pg_dump` captures one database, not cluster roles, so record the
roles a recovery must recreate. See PostgreSQL's
[backup documentation](https://www.postgresql.org/docs/16/backup-dump.html).

## Updates and rollback

1. Pass the repository gate and the production image smoke test, then build a new commit-tagged
   image and frontend bundle. Keep the previous ones.
2. Take and verify a backup. Run pending migrations and seeds once from the new image before starting
   it; stop if either fails. Keep the schema compatible with the previous release
   ([Migrations and rolling deployments](infrastructure.md#migrations-and-rolling-deployments)).
   A release that applies migrations `1793896076380` and `1793897757086` follows the
   [financial feature cutover](infrastructure.md#historical-settlements-and-recurring-contributions-cutover)
   instead of the steps below.
3. Replace the API with the [single-instance replacement](infrastructure.md#single-instance-replacement)
   procedure, keeping `--network spend-track`, `--restart unless-stopped`, the same env file, and the
   loopback binding from this guide. A single instance has a short outage. Never delete the database
   volume.
4. Wait for readiness, publish the new frontend bundle atomically, and repeat the browser
   verification. Keep the hashed assets that open tabs still reference and follow the frontend's PWA
   update guidance. Watch the JSON logs and the
   [email outbox](infrastructure.md#email-outbox-operations).
5. On failure, choose deliberately among three different operations:
   - **Application rollback:** run the previous image and frontend bundle. The database is unchanged,
     so this works only if the newer schema still supports the previous release.
   - **Schema revert:** run `migration:revert` from the newer image as described in
     [Rollback](infrastructure.md#rollback); a `down()` can drop data written since the release.
   - **Backup restore:** replaces everything written since the backup. Prefer a forward fix when
     production data would be lost.

## Continuous deployment

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) automates
[Updates and rollback](#updates-and-rollback) for this single-host layout. When `CI` succeeds on a
push to `main`, it builds the `prod` target from the exact commit CI tested, publishes it to GHCR,
and runs [`scripts/deploy/remote-deploy.sh`](../scripts/deploy/remote-deploy.sh) on the host through
[`scripts/deploy/deploy-job.sh`](../scripts/deploy/deploy-job.sh) over SSH. It does nothing until
the repository variable `DEPLOY_ENABLED` is `true`, so the workflow is skipped instead of failing
while no host is configured. The frontend bundle, the proxy, the first administrator, and off-host
backups stay manual.

### What a deployment does

1. **Image.** The workflow builds the commit and pushes `ghcr.io/<owner>/<repository>:<full commit SHA>`
   plus a moving `main` tag, with the repository name lowercased. It uses the job's `GITHUB_TOKEN`
   with `packages: write`; no other job can write packages. A CI run for a commit that is no longer
   the tip of `main`, for example a re-run of an older run, is skipped, so it cannot roll production
   back.
2. **Host.** The `production` job writes the deploy key to a mode `600` file, connects with
   `StrictHostKeyChecking=yes` against the pinned `DEPLOY_KNOWN_HOSTS` only, and uploads both scripts
   to `$DEPLOY_PATH`. The runner passes no runtime secret; the host's env file holds them all.
3. **Detached run.** `deploy-job.sh start` launches `remote-deploy.sh` with the image reference in
   its own session (`setsid nohup`, input from `/dev/null`) and returns at once, so a dropped SSH
   connection or a cancelled workflow cannot interrupt it. The deployment has the ID
   `<image tag>-<workflow run ID>-<run attempt>`, so a re-run never reuses an earlier run's files.
   Its output goes to `$DEPLOY_PATH/logs/deploy-<id>.log`; when the script exits, its exit status is
   written atomically to `$DEPLOY_PATH/logs/deploy-<id>.status`. The logs directory has mode `700`,
   the files mode `600`, and files older than 30 days are deleted at the next start.
4. **Follow.** The next step runs `deploy-job.sh follow` over SSH, which streams the log until the
   status file appears, and then fails the job with the script's exit status. When the connection
   drops, it reconnects up to five times and resumes from the last byte received. It gives up after
   30 minutes; the deployment then keeps running on the host, and the job fails with the log's path.
5. **Script.** It stops at the first failing step:
   1. takes an exclusive `flock` on `$DEPLOY_PATH/deploy.lock` and fails at once if another
      deployment holds it;
   2. checks the env file, the network, the PostgreSQL container, and that no `<api>-previous`
      container is left over;
   3. pulls the image;
   4. writes a custom-format `pg_dump` to `<backups>/<database>-<UTC timestamp>.dump` with mode `600`
      and checks that it is non-empty and readable by `pg_restore --list`;
   5. runs `migration:run:prod`, then `seed:prod`, as one-off containers on the network with the env
      file;
   6. replaces the API following [Single-instance replacement](infrastructure.md#single-instance-replacement):
      stops it, renames it to `<api>-previous`, and starts the new image with
      `--restart unless-stopped`, `--stop-timeout 30`, the same network and env file, and no
      published port;
   7. waits for `GET /api/health/ready` to return `200`, probing with `node` inside the container
      because the image has no `curl`. If the new container stops or the timeout passes, it prints
      the new container's logs, removes it, renames and restarts the previous one, and exits
      non-zero;
   8. on success removes `<api>-previous`, keeps the newest images of the repository plus the
      running one, and keeps the newest `<database>-*.dump` backups.

Only one deployment runs at a time. The workflow's concurrency group never cancels a running
workflow; while it runs, a newer queued run replaces an older queued one, so the latest `main`
commit wins. The group covers only the runner: cancelling the workflow, a follow timeout, or a lost
connection ends the workflow run while the host keeps deploying. The host lock covers that gap: a
run that starts meanwhile fails at once with `another deployment holds .../deploy.lock`; re-run it
once the earlier deployment has finished.

If the script itself is killed, it can leave the API stopped with `<api>-previous` in place. It
restores the previous container when it exits on `TERM`; after `kill -9` or a host crash, the next
run refuses to start until an operator restores
(`docker rm -f api && docker rename api-previous api && docker start api`) or removes the leftover
container.

The script never runs `docker compose down -v`, `docker volume prune`, or anything else that touches
the database volume.

### Inspect a deployment

When the workflow lost its connection or timed out, the job's error names the deployment's log. On
the host, as the deploy user:

```sh
ls -t /srv/spend-track/logs | head                          # newest deployments first
/srv/spend-track/deploy-job.sh follow <id>                  # stream the log until it finishes
cat /srv/spend-track/logs/deploy-<id>.status                # exit status; missing while still running
flock -n /srv/spend-track/deploy.lock true || echo running  # whether a deployment holds the lock
```

`deploy-job.sh follow` reads `DEPLOY_PATH`, which defaults to `/srv/spend-track`; set it for another
directory. A deployment that ran past the workflow is not reported to GitHub: check its status and
re-run the workflow if needed.

### Prepare the host once

Do the [host preparation](#prepare-the-host), [self-hosted PostgreSQL](#self-hosted-postgresql), and
[runtime environment](#runtime-environment) steps first, then:

1. **Deploy user.** Create a dedicated user, for example `deploy`, that can run `docker`. Membership
   in the `docker` group is equivalent to root on the host, so use the account for deployments only.
2. **Deploy key.** Generate a key pair without a passphrase on a trusted machine
   (`ssh-keygen -t ed25519 -N '' -C github-deploy -f deploy_key`). Append the public key to the deploy
   user's `~/.ssh/authorized_keys` with the `restrict` option (`restrict ssh-ed25519 AAAA... github-deploy`),
   which disables forwarding and terminal allocation. Store the private key as the `DEPLOY_SSH_KEY`
   secret, then delete both local copies.
3. **Host key.** Build the `DEPLOY_KNOWN_HOSTS` value from a channel you trust, such as the provider's
   console: each line is `<host> <key type> <public key>` from `/etc/ssh/ssh_host_*_key.pub`, with
   `[<host>]:<port>` as the host for a port other than 22. If you collect it with `ssh-keyscan`,
   compare its fingerprints with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the host.
   The workflow never scans keys itself, so a changed host key fails the deployment.
4. **Deployment directory.** Create `DEPLOY_PATH` (for example `/srv/spend-track`) owned by the deploy user
   with mode `700`. Keep `production.env` there, owned by the deploy user with mode `600`: the Docker
   CLI reads `--env-file` as the calling user. Backups go to `$DEPLOY_PATH/backups` by default,
   deployment logs to `$DEPLOY_PATH/logs`.
5. **Detached processes.** The scripts need `flock` and `setsid` from util-linux, which Debian and
   Ubuntu install by default. The deployment must outlive the SSH session, so keep systemd-logind's
   `KillUserProcesses=no`, the default on Debian and Ubuntu; with `yes`, logind kills it when the
   session closes.
6. **Network and proxy.** The workflow starts the API with no published port, so the proxy must run
   in a container on the same Docker network and forward `/api/` to `api:3000`. A proxy on the host
   that targets `127.0.0.1:3000` cannot reach this container.
7. **Registry access.** New GHCR packages are private. Either make the package public in its
   settings after the first publish, or, as the deploy user, run `docker login ghcr.io` once with a
   personal access token (classic) that has only `read:packages`. The token stays in the deploy
   user's Docker configuration; the workflow never sends registry credentials to the host. Rotate it
   before it expires.

The first automatic deployment also works on an empty database: migrations and seeds create the
schema, roles, abilities, and the global transaction category catalog. Create the first administrator afterwards as described in
[First release](#first-release).

### GitHub configuration

Create the `production` environment under **Settings → Environments**. Restrict its deployment
branches to `main` and add required reviewers if releases need approval; the deploy job waits for
them. The branch restriction is the authoritative guard: GitHub enforces it before the job receives
the environment's secrets, whereas the workflow's own `main` check runs from the dispatched ref and
anyone who can push a branch can edit it there. Then set:

| Name | Kind | Where | Value |
| --- | --- | --- | --- |
| `DEPLOY_ENABLED` | Variable | Repository | `true` to enable deployments. The workflow checks it before entering the environment, so it must be a repository variable |
| `DEPLOY_HOST` | Variable | `production` | Host name or IP address |
| `DEPLOY_USER` | Variable | `production` | The deploy user |
| `DEPLOY_PATH` | Variable | `production` | Absolute deployment directory, for example `/srv/spend-track` |
| `DEPLOY_SSH_PORT` | Variable, optional | `production` | SSH port; defaults to `22` |
| `DEPLOY_SSH_KEY` | Secret | `production` | The deploy private key |
| `DEPLOY_KNOWN_HOSTS` | Secret | `production` | The host's `known_hosts` lines |

The script's other settings default to the names in this guide. Override one by setting an
environment variable of the same name in `production`; the workflow forwards only these names, and
only values made of letters, digits, `.`, `_`, `-`, and `/`:

| Variable | Default |
| --- | --- |
| `DEPLOY_ENV_FILE` | `$DEPLOY_PATH/production.env` |
| `DEPLOY_NETWORK` | `spend-track` |
| `DEPLOY_API_CONTAINER` | `api` (the previous container becomes `<name>-previous`) |
| `DEPLOY_POSTGRES_CONTAINER` | `spend-track-postgres` |
| `DEPLOY_DB_NAME` / `DEPLOY_DB_USER` | `spend_track` / `spend_track`, used by `pg_dump` |
| `DEPLOY_BACKUP_DIR` | `$DEPLOY_PATH/backups` |
| `DEPLOY_KEEP_IMAGES` | `3` |
| `DEPLOY_KEEP_BACKUPS` | `7` |
| `DEPLOY_READY_TIMEOUT_SECONDS` | `120` |

To disable deployments, set `DEPLOY_ENABLED` to anything else or delete it.

### Migrations run on every push to `main`

Every merge to `main` that passes CI runs pending migrations against production, right after the
backup and before the new API starts. The previous API keeps running against the migrated schema
until it is stopped, and a rollback runs the previous image against it, so every migration must stay
backward compatible: expand first and contract in a later release
([Migrations and rolling deployments](infrastructure.md#migrations-and-rolling-deployments)). A
migration that cannot be compatible needs a manual release with deployments disabled. Migrations
`1793896076380` and `1793897757086` are such migrations: apply them through the
[financial feature cutover](infrastructure.md#historical-settlements-and-recurring-contributions-cutover)
before enabling continuous deployment on a host that does not have them yet.

### Redeploy and roll back

Run the workflow manually from **Actions → Deploy → Run workflow**, or with the GitHub CLI:

```sh
gh workflow run deploy.yml --ref main                              # rebuild and redeploy the current main commit
gh workflow run deploy.yml --ref main -f image_tag=<full commit SHA>  # deploy an already published image
```

Every manual run must start from `main`, with or without `image_tag`; a run from another branch
fails before it builds or deploys anything, and the `production` environment's branch restriction
([GitHub configuration](#github-configuration)) rejects it even if that check is removed. Without
`image_tag`, the run builds the current `main` commit, as a push would, but only after `CI` has
succeeded for a push of that commit; otherwise it fails, so wait for CI first. With `image_tag`, it
skips the build, checks that the tag is published, and deploys it. Use the full
commit SHA of a previous release to roll back. A rollback still takes a backup and runs
`migration:run:prod` and `seed:prod` from the older image, which apply nothing new: **rolling back
the image does not roll back migrations.** Revert the schema separately when needed, as described in
[Rollback](infrastructure.md#rollback). The script pulls the tag in every run, so keep the
published images of recent releases in GHCR.

The script can also be run on the host directly, for example while GitHub is unavailable. It takes
the same lock. In the foreground, closing the terminal interrupts it and restores the previous
container; detach it like the workflow does to survive a lost connection:

```sh
DEPLOY_PATH=/srv/spend-track /srv/spend-track/remote-deploy.sh ghcr.io/<owner>/<repository>:<full commit SHA>
DEPLOY_PATH=/srv/spend-track /srv/spend-track/deploy-job.sh start manual-1 ghcr.io/<owner>/<repository>:<full commit SHA>
DEPLOY_PATH=/srv/spend-track /srv/spend-track/deploy-job.sh follow manual-1
```

## Manual hosting work

This repository and its CI provision no external service. Choosing the host and domain, DNS,
certificates and renewal, private networks and firewall, secret injection, persistent storage, SMTP
verification, frontend bundle publication, restart supervision, probe and log monitoring, and
off-host backup scheduling with restore drills remain manual. Publishing the API image and replacing
the API are manual unless [continuous deployment](#continuous-deployment) is enabled.

References: [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/)
explains loopback bindings; [Nodemailer SMTP](https://nodemailer.com/smtp) defines the TLS settings.
