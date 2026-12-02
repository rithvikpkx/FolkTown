#!/bin/sh
# Batch ambientCG fetch: sheets for queries, then gets. Run from worktree root.
# usage: sh tools/alt-dorms-sw/acg-batch.sh sheets q1 q2 ...   |   sh ... get Id:name Id:name ...  (env RES=1K|2K)
cd "$(dirname "$0")/../.."
mode=$1; shift
OUT=packages/saltline/public/campus/hifi/alt-dorms-sw
for a in "$@"; do
  if [ "$mode" = sheets ]; then
    uv run -q --with pillow tools/alt-dorms-sw/acg.py sheet "$a"
  else
    id=${a%%:*}; nm=${a#*:}
    uv run -q --with pillow tools/alt-dorms-sw/acg.py get "$id" "${RES:-1K}" "$OUT" "$nm"
  fi
done
