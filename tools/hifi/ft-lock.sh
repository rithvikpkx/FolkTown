#!/bin/zsh
# Usage: ft-lock.sh <command...>
# Runs the command while holding one of 2 shared slots (Chrome/Vite/vite-build jobs across all
# FolkTown hifi teams). A new job only starts while system memory free >= 30%.
# The coordinator's watchdog (.worktrees/.cache/ft-watchdog.sh) kills headless Chrome jobs if free
# memory falls below 15%; a job killed that way exits non-zero: wait a few minutes before retrying.
# Re-entrant: a job already holding a slot (FT_LOCK_HELD, also checked by collision-bake.mjs) runs nested
# jobs in its own slot. Without this, two wrapped bakes each hold a slot and wait forever for a third.
if [ -n "$FT_LOCK_HELD" ]; then exec "$@"; fi
export FT_LOCK_HELD=1
while true; do
  free=$(memory_pressure 2>/dev/null | awk -F': ' '/free percentage/ {gsub("%","",$2); print $2}')
  if [ -z "$free" ] || [ "$free" -ge 30 ]; then
    for slot in 1 2; do
      lockf -s -t 0 /tmp/folktown-heavy-$slot.lock "$@"
      rc=$?
      if [ $rc -ne 75 ]; then exit $rc; fi
    done
  fi
  sleep 10
done
