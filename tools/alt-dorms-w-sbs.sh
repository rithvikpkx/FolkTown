#!/bin/zsh
# dorms-w review pair: real photo (left) beside the in-game shot (right), both scaled to one height, labelled,
# written as a JPEG of at most ~300 KB.  usage: tools/alt-dorms-w-sbs.sh <photo> <shot> <out.jpg> [height=540]
set -e
P=$1 S=$2 O=$3 H=${4:-540}
lab() { magick "$1" -resize x$H -gravity northwest -fill '#0008' -draw "rectangle 0,0 $(( ${#2} * 11 + 16 )),28" -font /System/Library/Fonts/Supplemental/Arial.ttf -fill white -pointsize 20 -annotate +8+3 "$2" "$3"; }
D=${O:h}/.sbs-$$; mkdir -p $D
lab "$P" photo $D/a.png; lab "$S" "in game" $D/b.png
magick $D/a.png $D/b.png -background black -splice 6x0 +append -chop 6x0 $D/c.png
q=86; while :; do magick $D/c.png -strip -quality $q "$O"; sz=$(stat -f %z "$O"); (( sz <= 300000 || q <= 50 )) && break; q=$(( q - 6 )); done
rm -rf $D; echo "$O $sz q$q"
