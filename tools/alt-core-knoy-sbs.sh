#!/bin/sh
# Knoy side-by-side shots: crop renders to 900x812 (drop the status strip), pair with reference photos.
set -e
cd "$(dirname "$0")/.."
mkdir -p /tmp/ac
R=reference/alt/knoy S=tools/shots O=docs/alt/shots/academic-core
for n in spring stepped street tower air far; do
  uv run -q --with pillow python -c "from PIL import Image; Image.open('$S/ac-kn-$n.png').crop((0,24,900,812)).save('/tmp/ac/kn-$n.png')"
done
P="uv run -q --with pillow python tools/alt-core-sbs.py"
$P $O/knoy-sbs-spring.jpg $R/entrance-court-spring.jpg /tmp/ac/kn-spring.png
$P $O/knoy-sbs-stepped.jpg $R/entrance-stepped-facade.jpg /tmp/ac/kn-stepped.png
$P $O/knoy-sbs-street.jpg $R/distant-street-flag.jpg /tmp/ac/kn-street.png
$P $O/knoy-sbs-tower.jpg $R/tower-ribbon-windows-autumn.jpg /tmp/ac/kn-tower.png
$P $O/knoy-air-far.jpg $R/aerial-oblique-2009.jpg /tmp/ac/kn-air.png $R/distant-snow-lawn.jpg /tmp/ac/kn-far.png
