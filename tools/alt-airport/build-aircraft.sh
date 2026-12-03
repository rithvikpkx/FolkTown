#!/bin/zsh
# Rebuild the web-ready Purdue PA-28 Archer and PA-44 Seminole GLBs for the airport ramp.
# usage: zsh tools/alt-airport/build-aircraft.sh   (from the repo root; needs uv, node, python3)
# Livery textures are painted by paint-livery.py; the Seminole is kitbashed by kitbash-seminole.py.
set -e
M=data/raw/alt-airport/models
OUT=packages/saltline/public/campus/hifi/airport-aircraft
PRE=reference/alt/airport-models
W=/tmp/acb-build
mkdir -p $OUT $PRE $W
PAINT=(uv run -q --with pillow --with numpy python tools/alt-airport/paint-livery.py)
SKIP=(--skip propdisc --skip propblur --skip flash --skip glow)

# PA-28 copy whose spinner uses a black texture instead of the fuselage atlas
AC=$W/pa-28-spinner.ac
cp tools/alt-airport/pa-28-spinner.ac $AC 2>/dev/null || cp /tmp/acb/pa-28-spinner.ac $AC
uv run -q --with pillow python -c "from PIL import Image; Image.new('RGB',(8,8),(18,18,18)).save('$W/spinner-black.png')"

archer() { # reg fleet outname
  d=$W/$3; mkdir -p $d
  $PAINT archer $1 $2 $d/28-fus.png
  cp $W/spinner-black.png $d/
  python3 tools/alt-airport/ac2glb.py $AC $d/raw.glb --tex-dir $d $SKIP
  node tools/alt-airport/aircraft-web.mjs $d/raw.glb $OUT/$3.glb
  node tools/alt-airport/glbpreview-hi.mjs $OUT/$3.glb $PRE/$3.png
}
archer N662PU 62 archer-purdue
archer N654PU 54 archer-purdue-n654pu
archer N850PU 50 archer-purdue-n850pu

# Seminole: kitbash from the PA-28 without prop/spinner/beacon
d=$W/seminole; mkdir -p $d
$PAINT seminole N571PU 71 $d/28-fus.png
python3 tools/alt-airport/ac2glb.py $M/fg-pa28/pa-28.ac $d/raw.glb --tex-dir $d $SKIP --skip prop --skip spinner --skip beacon
uv run -q --with numpy python tools/alt-airport/kitbash-seminole.py $d/raw.glb $d/kb.glb
node tools/alt-airport/aircraft-web.mjs $d/kb.glb $OUT/seminole-purdue.glb
node tools/alt-airport/glbpreview-hi.mjs $OUT/seminole-purdue.glb $PRE/seminole-purdue.png

# Cirrus SR20 stand-in: FGAddon Cirrus-SR22 AI model repainted, decimated 22.8k -> 5.7k tris
d=$W/sr20; mkdir -p $d
$PAINT sr20 N584PU 84 $d/texture.png
python3 tools/alt-airport/ac2glb.py $M/fg-sr22/sr22.ac $d/raw.glb --tex-dir $d $SKIP
node tools/alt-airport/aircraft-web.mjs $d/raw.glb $OUT/cirrus-sr20.glb --ratio 0.25 --error 0.01
node tools/alt-airport/glbpreview-hi.mjs $OUT/cirrus-sr20.glb $PRE/cirrus-sr20.png

# Straight web copies of the surveyed FlightGear AI models (see reference/alt/airport-models.md)
D=$M/fg-citation-bravo
python3 tools/alt-airport/ac2glb.py $D/bravo.ac $W/bravo.glb --tex-dir $D --skip Flash --skip glow --skip Recog --skip Wlight
node tools/alt-airport/aircraft-web.mjs $W/bravo.glb $OUT/citation-bravo.glb
node tools/alt-airport/aircraft-web.mjs $M/fg-crj200/crj200-united.glb $OUT/crj200-united.glb
node tools/alt-airport/aircraft-web.mjs $M/fg-kingair-b200/kingair-b200.glb $OUT/kingair-b200.glb
node tools/alt-airport/aircraft-web.mjs $M/fg-oshkosh-arff/hoskosh-ti-1500.glb $OUT/oshkosh-arff.glb
node tools/alt-airport/aircraft-web.mjs $M/fg-da42/da42.glb $OUT/da42.glb --ratio 0.2 --error 0.01
for n in citation-bravo crj200-united kingair-b200 oshkosh-arff da42; do
  node tools/alt-airport/glbpreview-hi.mjs $OUT/$n.glb $PRE/$n.png
done
