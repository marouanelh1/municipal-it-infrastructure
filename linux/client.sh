#!/usr/bin/env bash
# Ubuntu client. No password is stored. Read only the six named plan values.
set -euo pipefail
load_plan() {
  while IFS='=' read -r key value || [[ -n "$key" ]]; do
    value=${value%$'\r'}
    case "$key" in
      DOMAIN|DC|DNS_IP|LINUX_HOST|LINUX_IP|PREFIX) printf -v "$key" '%s' "$value" ;;
      *) echo 'Unexpected plan key' >&2; exit 2 ;;
    esac
  done < "$1"
  [[ "$DOMAIN" =~ ^[a-z][a-z0-9-]+\.test$ && "$DC" =~ ^[A-Za-z0-9-]+\.[a-z0-9-]+\.test$ && "${DC#*.}" == "$DOMAIN" ]] || exit 2
  [[ "$LINUX_HOST" =~ ^[a-z][a-z0-9-]+$ && "$PREFIX" =~ ^[A-Z][A-Z0-9]{1,3}$ ]] || exit 2
  [[ "$DNS_IP" =~ ^[0-9.]+$ && "$LINUX_IP" =~ ^[0-9.]+$ ]] || exit 2
}
load_plan "${2:-lab.env}"
case "${1:-check}" in
  check)
    [[ "$(hostname -s)" == "$LINUX_HOST" ]]
    ip -o -4 addr show | grep -F " $LINUX_IP/24 " >/dev/null
    getent ahostsv4 "$DC" | grep -F "$DNS_IP " >/dev/null
    getent ahostsv4 "$LINUX_HOST.$DOMAIN" | grep -F "$LINUX_IP " >/dev/null
    realm discover "$DOMAIN"
    echo 'Lab DNS and domain discovery OK' ;;
  join)
    [[ "${3:-}" == "$DOMAIN" && -n "${4:-}" ]] || { echo 'join lab.env DOMAIN delegated-user'; exit 2; }
    bash "$0" check "$2"
    if ! realm list --name-only | grep -Fxi "$DOMAIN" >/dev/null; then
      sudo realm join --user="$4" "$DOMAIN"
    fi
    sudo adcli testjoin --domain="$DOMAIN"
    ;;
  verify)
    [[ "${3:-}" =~ ^[a-z0-9-]+$ && "${4:-}" =~ ^[A-Z][A-Z0-9]{1,5}$ ]] || exit 2
    id "$3@$DOMAIN"
    smbclient "//$DC/$PREFIX-$4" -U "$3@$DOMAIN" -c 'ls'
    ;;
  *) echo 'Modes: check, join, verify' >&2; exit 2 ;;
esac
