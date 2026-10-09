#!/usr/bin/env bash
set -Eeuo pipefail
# Resolve only this installed bundle; never source a secrets file as shell code.
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec python3 "$script_dir/operations.py" "$@"
