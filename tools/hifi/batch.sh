#!/bin/zsh
# usage: batch.sh <team> [team...]  — merge hifi/<team> tips into high-fidelity-maps, apply viewpoints, build, check, push
S=$(cd "$(dirname "$0")" && pwd)
L=$S/ft-lock.sh
cd "$S/../.." || exit 1
for b in "$@"; do
  if git merge --no-ff --no-edit -q hifi/$b >/dev/null 2>&1; then echo "$b ok"; else echo "$b CONFLICT"; git diff --name-only --diff-filter=U; git merge --abort; exit 1; fi
done
python3 $S/set-views.py packages/saltline/src/campus/hifi/viewpoints.json
git add packages/saltline/src/campus/hifi/viewpoints.json && git commit -qm "hifi: viewpoints for merged hotspots" 2>/dev/null
# saltline-check builds itself; run the two checks sequentially (parallel runs race on dist/)
$L node tools/saltline-check.mjs > /tmp/ft-c1.log 2>&1; echo CHECK1=$? >> /tmp/ft-c1.log
PAGE='index.html?walk=1' $L node tools/saltline-check.mjs > /tmp/ft-c2.log 2>&1; echo CHECK2=$? >> /tmp/ft-c2.log
tail -3 /tmp/ft-c1.log /tmp/ft-c2.log
if grep -q CHECK1=0 /tmp/ft-c1.log && grep -q CHECK2=0 /tmp/ft-c2.log; then
  git push -q origin high-fidelity-maps && echo PUSHED $(git rev-parse --short HEAD)
else
  echo "CHECKS FAILED - not pushed"
fi
