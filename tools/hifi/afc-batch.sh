#!/bin/zsh
# fields-corec batch: saltline checks (shooter + walk), travel test (walk), then shot poses given as args. Log: /tmp/afc-batch.log
cd "$(dirname "$0")/../.."
export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true
: ${READY_MS:=20000}
export READY_MS
{
  echo "== check shooter"; tools/hifi/ft-lock.sh node tools/saltline-check.mjs; echo "exit $?"
  echo "== check walk"; PAGE='index.html?walk=1' tools/hifi/ft-lock.sh node tools/saltline-check.mjs; echo "exit $?"
  if [ -z "$SKIP_TRAVEL" ]; then echo "== travel walk"; MODE=walk tools/hifi/ft-lock.sh node tools/alt-travel-test.mjs; echo "exit $?"; fi
  if [ $# -gt 0 ]; then echo "== shots"; tools/hifi/ft-lock.sh node tools/alt-fields-corec-shots.mjs "$@"; echo "exit $?"; fi
} > /tmp/afc-batch.log 2>&1
tail -c 6000 /tmp/afc-batch.log
