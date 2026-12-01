#!/bin/zsh
# Usage: ft-lock.sh <command...>
# Runs the command while holding one of 6 shared slots (Chrome/Vite/vite-build jobs across all
# FolkTown hifi teams). A new job only starts while system memory free >= 12% (~90% usage cap).
while true; do
  free=$(memory_pressure 2>/dev/null | awk -F': ' '/free percentage/ {gsub("%","",$2); print $2}')
  if [ -z "$free" ] || [ "$free" -ge 12 ]; then
    for slot in 1 2 3 4 5 6; do
      lockf -s -t 0 /tmp/folktown-heavy-$slot.lock "$@"
      rc=$?
      if [ $rc -ne 75 ]; then exit $rc; fi
    done
  fi
  sleep 5
done
