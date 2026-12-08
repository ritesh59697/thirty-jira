#!/usr/bin/env bash
# Run the project-local Forge CLI under the Node version in .nvmrc (the global `forge` here is Foundry's).
set -euo pipefail
cd "$(dirname "$0")/.."
source "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null
nvm exec --silent "$(cat .nvmrc)" ./node_modules/.bin/forge "$@"
