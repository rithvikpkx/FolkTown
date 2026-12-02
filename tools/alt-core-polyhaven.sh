#!/usr/bin/env bash
# Download Poly Haven (CC0) texture sets at 2k into data/raw/alt-academic-core/polyhaven/<id>/
# usage: tools/alt-core-polyhaven.sh id1 id2 ...
set -e
cd "$(dirname "$0")/.."
for id in "$@"; do
  d=data/raw/alt-academic-core/polyhaven/$id; mkdir -p "$d"
  for k in diff nor_gl rough ao; do
    f="$d/${id}_${k}_2k.jpg"; [ -s "$f" ] && continue
    curl -sfL -o "$f" "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/$id/${id}_${k}_2k.jpg" || { rm -f "$f"; echo "miss $id $k"; }
    sleep 0.3
  done
  ls -la "$d"
done
