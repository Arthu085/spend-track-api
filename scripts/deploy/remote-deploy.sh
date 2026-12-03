#!/usr/bin/env bash

set -euo pipefail
umask 077

IMAGE="${1:-}"
DEPLOY_PATH="${DEPLOY_PATH:-/srv/spend-track}"
LOCK_FILE="$DEPLOY_PATH/deploy.lock"
ENV_FILE="${DEPLOY_ENV_FILE:-$DEPLOY_PATH/production.env}"
NETWORK="${DEPLOY_NETWORK:-spend-track}"
API="${DEPLOY_API_CONTAINER:-api}"
PREVIOUS="$API-previous"
POSTGRES="${DEPLOY_POSTGRES_CONTAINER:-spend-track-postgres}"
DB_NAME="${DEPLOY_DB_NAME:-spend_track}"
DB_USER="${DEPLOY_DB_USER:-spend_track}"
BACKUP_DIR="${DEPLOY_BACKUP_DIR:-$DEPLOY_PATH/backups}"
KEEP_IMAGES="${DEPLOY_KEEP_IMAGES:-3}"
KEEP_BACKUPS="${DEPLOY_KEEP_BACKUPS:-7}"
READY_TIMEOUT_SECONDS="${DEPLOY_READY_TIMEOUT_SECONDS:-120}"

# shellcheck disable=SC2016
READY_PROBE='fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/health/ready`, { signal: AbortSignal.timeout(5000) }).then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))'

replacing=false
api_is_new=false
renamed=false
previous_was_running=false

step() { printf '\n==> %s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
fail() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

container_exists() { docker container inspect "$1" >/dev/null 2>&1; }
container_status() { docker container inspect -f '{{.State.Status}}' "$1" 2>/dev/null || true; }

require_positive_integer() {
  [[ $2 =~ ^[1-9][0-9]*$ ]] || fail "$1 must be a positive integer, got '$2'"
}

restore_previous() {
  step 'Restoring the previous API container'
  if $api_is_new && container_exists "$API"; then
    printf -- '--- logs of the new API container ---\n' >&2
    docker logs --tail 100 "$API" >&2 || true
    docker rm -f "$API" >/dev/null 2>&1 || warn "could not remove the new container $API"
  fi
  if $renamed; then
    docker rename "$PREVIOUS" "$API" >/dev/null 2>&1 ||
      { warn "could not rename $PREVIOUS back to $API; restore it manually"; return; }
  fi
  if $previous_was_running; then
    docker start "$API" >/dev/null 2>&1 || warn "could not start the previous container $API"
  fi
}

on_exit() {
  local status=$?
  if ((status != 0)) && $replacing; then
    restore_previous
  fi
  exit "$status"
}
trap on_exit EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

image_repository() {
  local repository="${1%@*}"
  [[ ${repository##*/} == *:* ]] && repository="${repository%:*}"
  printf '%s\n' "$repository"
}

acquire_lock() {
  exec 9>>"$LOCK_FILE"
  flock -n 9 || fail "another deployment holds $LOCK_FILE"
}

preflight() {
  [[ -n $IMAGE ]] || fail "usage: $0 <image>"
  require_positive_integer DEPLOY_KEEP_IMAGES "$KEEP_IMAGES"
  require_positive_integer DEPLOY_KEEP_BACKUPS "$KEEP_BACKUPS"
  require_positive_integer DEPLOY_READY_TIMEOUT_SECONDS "$READY_TIMEOUT_SECONDS"
  [[ -r $ENV_FILE ]] || fail "env file $ENV_FILE is missing or unreadable"
  docker network inspect "$NETWORK" >/dev/null 2>&1 || fail "Docker network $NETWORK does not exist"
  [[ "$(container_status "$POSTGRES")" == running ]] || fail "PostgreSQL container $POSTGRES is not running"
  if container_exists "$PREVIOUS"; then
    fail "container $PREVIOUS exists from an earlier deployment; restore or remove it first"
  fi
}

pull_image() {
  step "Pulling $IMAGE"
  docker pull --quiet "$IMAGE"
}

back_up_database() {
  step "Backing up database $DB_NAME"
  mkdir -p "$BACKUP_DIR"
  local backup
  backup="$BACKUP_DIR/$DB_NAME-$(date -u +%Y%m%dT%H%M%SZ).dump"
  if ! docker exec "$POSTGRES" pg_dump -U "$DB_USER" -d "$DB_NAME" --format=custom >"$backup"; then
    rm -f "$backup"
    fail 'pg_dump failed'
  fi
  chmod 600 "$backup"
  [[ -s $backup ]] || fail "backup $backup is empty"
  docker exec -i "$POSTGRES" pg_restore --list <"$backup" >/dev/null ||
    fail "backup $backup is not a readable custom-format archive"
  printf '%s\n' "$backup"
}

run_once() {
  step "Running $1"
  docker run --rm --network "$NETWORK" --env-file "$ENV_FILE" "$IMAGE" npm run "$1"
}

start_api() {
  docker run -d --name "$API" --restart unless-stopped --stop-timeout 30 \
    --network "$NETWORK" --env-file "$ENV_FILE" "$IMAGE" >/dev/null
}

wait_until_ready() {
  step "Waiting up to ${READY_TIMEOUT_SECONDS}s for readiness"
  local deadline=$((SECONDS + READY_TIMEOUT_SECONDS))
  until docker exec "$API" node -e "$READY_PROBE" >/dev/null 2>&1; do
    [[ "$(container_status "$API")" == running ]] || fail 'the new API container is not running'
    ((SECONDS < deadline)) || fail "readiness did not return 200 within ${READY_TIMEOUT_SECONDS}s"
    sleep 2
  done
}

replace_api() {
  step "Replacing $API"
  replacing=true
  if container_exists "$API"; then
    [[ "$(container_status "$API")" == running ]] && previous_was_running=true
    docker stop -t 30 "$API" >/dev/null
    docker rename "$API" "$PREVIOUS"
    renamed=true
  fi
  api_is_new=true
  start_api
  wait_until_ready
  replacing=false
  printf 'ready: %s\n' "$IMAGE"
}

remove_previous() {
  if container_exists "$PREVIOUS"; then
    docker rm "$PREVIOUS" >/dev/null || warn "could not remove $PREVIOUS"
  fi
}

prune_images() {
  step "Keeping the newest $KEEP_IMAGES images"
  local repository current id ref
  local -a ids refs
  repository="$(image_repository "$IMAGE")"
  current="$(docker container inspect -f '{{.Image}}' "$API")"
  mapfile -t ids < <(docker image ls --no-trunc --quiet "$repository" | sort -u)
  ((${#ids[@]} > KEEP_IMAGES)) || return 0
  mapfile -t ids < <(docker image inspect -f '{{.Created}} {{.Id}}' "${ids[@]}" | sort -r | cut -d' ' -f2)
  for id in "${ids[@]:KEEP_IMAGES}"; do
    [[ $id == "$current" ]] && continue
    refs=()
    while IFS= read -r ref; do
      [[ $ref == "$repository":* ]] && refs+=("$ref")
    done < <(docker image inspect -f '{{range .RepoTags}}{{println .}}{{end}}' "$id")
    ((${#refs[@]})) || refs=("$id")
    docker image rm "${refs[@]}" >/dev/null || warn "could not remove image $id"
  done
}

prune_backups() {
  step "Keeping the newest $KEEP_BACKUPS backups"
  local -a backups
  shopt -s nullglob
  backups=("$BACKUP_DIR/$DB_NAME"-[0-9]*T[0-9]*Z.dump)
  shopt -u nullglob
  local excess=$((${#backups[@]} - KEEP_BACKUPS))
  ((excess > 0)) || return 0
  rm -f -- "${backups[@]:0:excess}"
}

acquire_lock
preflight
pull_image
back_up_database
run_once migration:run:prod
run_once seed:prod
replace_api
remove_previous
prune_images
prune_backups
step "Deployed $IMAGE"
