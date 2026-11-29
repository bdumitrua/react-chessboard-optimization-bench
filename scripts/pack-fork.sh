#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || -z ${1:-} || ! ${2:-} =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]; then
  printf 'Usage: %s <commit> <name>\n' "${0##*/}" >&2
  printf 'Pass a file name without the .tgz suffix, such as react-chessboard-handlers.\n' >&2
  exit 2
fi

commit=$1
name=$2
repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
local_fork="${REACT_CHESSBOARD_FORK:-"$repo_dir/../react-chessboard"}"
remote_fork=https://github.com/bdumitrua/react-chessboard.git
work_dir=$(mktemp -d)
trap 'rm -rf -- "$work_dir"' EXIT

if resolved_commit=$(git -C "$local_fork" rev-parse --verify --end-of-options "${commit}^{commit}" 2>/dev/null); then
  printf '[1/5] Cloning local fork at %s\n' "$resolved_commit"
  git clone --no-local --no-checkout -- "$local_fork" "$work_dir/fork"
  if ! git -C "$work_dir/fork" cat-file -e "$resolved_commit^{commit}" 2>/dev/null; then
    git -C "$work_dir/fork" fetch --no-tags origin "$resolved_commit"
  fi
else
  printf '[1/5] Cloning the fork from %s\n' "$remote_fork"
  git clone --no-checkout -- "$remote_fork" "$work_dir/fork"
  resolved_commit=$(git -C "$work_dir/fork" rev-parse --verify --end-of-options "${commit}^{commit}")
fi
git -C "$work_dir/fork" checkout --detach "$resolved_commit"

cd -- "$work_dir/fork"
printf '[2/5] Installing fork dependencies with the frozen pnpm lockfile\n'
HUSKY=0 corepack pnpm install --frozen-lockfile

printf '[3/5] Building the library\n'
corepack pnpm build

printf '[4/5] Packing the library\n'
# npm still prints the prepare hook output before the archive name, which comes last.
archive=$(npm pack --ignore-scripts --pack-destination "$work_dir" | tail -n 1)

printf '[5/5] Writing vendor/%s.tgz\n' "$name"
mkdir -p -- "$repo_dir/vendor"
mv -- "$work_dir/$archive" "$repo_dir/vendor/$name.tgz"
