#!/usr/bin/env bash
# Point manifest.yml at one of the two app registrations kept in .env.
#   scripts/use-app.sh thirty   -> THIRTY_APP_ID (Marketplace listing)
#   scripts/use-app.sh judges   -> JUDGES_APP_ID (shared by install link)
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env; set +a
case "${1:-}" in
  thirty) id="$THIRTY_APP_ID" ;;
  judges) id="$JUDGES_APP_ID" ;;
  *) echo "usage: $0 thirty|judges" >&2; exit 1 ;;
esac
sed -i '' -E "s#^(  id: )ari:cloud:ecosystem::app/.*#\1${id}#" manifest.yml
grep -n "id: ari" manifest.yml
