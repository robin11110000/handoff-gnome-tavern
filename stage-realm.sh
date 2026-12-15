#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ! "$1" =~ ^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$ ]]; then
  printf 'Usage: %s <public g1 wallet address>\n' "$0" >&2
  exit 2
fi

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
pkg="gno.land/r/$1/handoff/v1"
dest="$root/dist/$1/handoff/v1"

mkdir -p -- "$dest"
cp -- "$root/handoff.gno" "$dest/handoff.gno"
printf 'module = "%s"\ngno = "0.9"\n' "$pkg" > "$dest/gnomod.toml"
printf 'Directory: %s\nPackage: %s\n' "$dest" "$pkg"
