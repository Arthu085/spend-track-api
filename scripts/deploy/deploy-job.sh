#!/usr/bin/env bash

set -euo pipefail
umask 077

DEPLOY_PATH="${DEPLOY_PATH:-/srv/spend-track}"
LOG_DIR="$DEPLOY_PATH/logs"
DEPLOY_SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/remote-deploy.sh"
LOG_RETENTION_DAYS=30
POLL_SECONDS=2

fail() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

usage() {
  fail "usage: $0 start <id> <image> | follow <id> [offset] [timeout seconds]"
}

log_file() { printf '%s/deploy-%s.log\n' "$LOG_DIR" "$1"; }
status_file() { printf '%s/deploy-%s.status\n' "$LOG_DIR" "$1"; }

require_id() {
  [[ $1 =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]*$ ]] || fail "invalid deployment id '$1'"
}

start() {
  local id=$1 image=$2 log status
  require_id "$id"
  [[ -n $image ]] || usage
  log="$(log_file "$id")"
  status="$(status_file "$id")"
  install -d -m 700 "$LOG_DIR"
  find "$LOG_DIR" -maxdepth 1 -type f -name 'deploy-*' -mtime "+$LOG_RETENTION_DAYS" -delete
  [[ ! -e $log && ! -e $status ]] || fail "deployment $id was already started; see $log"
  : >"$log"
  # shellcheck disable=SC2016
  setsid nohup bash -c '"$1" "$2"; printf "%s\n" "$?" >"$3.tmp" && mv "$3.tmp" "$3"' \
    deploy-job "$DEPLOY_SCRIPT" "$image" "$status" </dev/null >>"$log" 2>&1 &
  printf 'started deployment %s; log: %s\n' "$id" "$log"
}

follow() {
  local id=$1 offset=${2:-0} timeout=${3:-1800} log status size finished
  require_id "$id"
  [[ $offset =~ ^[0-9]+$ && $timeout =~ ^[0-9]+$ ]] || usage
  log="$(log_file "$id")"
  status="$(status_file "$id")"
  [[ -e $log ]] || fail "no deployment $id in $LOG_DIR"
  local deadline=$((SECONDS + timeout))
  while :; do
    finished=false
    [[ -e $status ]] && finished=true
    size=$(wc -c <"$log")
    if ((size > offset)); then
      tail -c "+$((offset + 1))" "$log" | head -c "$((size - offset))"
      offset=$size
    fi
    $finished && return 0
    if ((SECONDS >= deadline)); then
      printf 'error: deployment %s is still running after %ss; see %s\n' "$id" "$timeout" "$log" >&2
      exit 124
    fi
    sleep "$POLL_SECONDS"
  done
}

case "${1:-}" in
  start) (($# == 3)) || usage; start "$2" "$3" ;;
  follow) (($# >= 2 && $# <= 4)) || usage; follow "$2" "${3:-0}" "${4:-1800}" ;;
  *) usage ;;
esac
