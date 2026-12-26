#!/bin/sh
# Assemble the launch film.
#   python studio/film.py model.glb FRAMES <shots> …   (Blender's bpy; the slow part)
#   python studio/score.py WORK/score.wav
#   sh studio/film/build.sh FRAMES WORK out.mp4          (1080 × 1920)
#   UHD=1 SILENT=1 sh studio/film/build.sh …             (2160 × 3840, no sound track)
set -e
here=$(cd "$(dirname "$0")" && pwd); frames=$1; work=$2; out=$3
mkdir -p "$work/edit"
dpr=1 fringe=1 rate="-crf 19 -maxrate 14M -bufsize 28M"
[ -n "$UHD" ] && dpr=2 fringe=2 rate="-crf 21 -maxrate 30M -bufsize 60M"
if [ -n "$SILENT" ]; then sound="" audio="-an"; else sound="-i $work/score.wav" audio="-af volume=-2.4dB -c:a aac -b:a 256k -shortest"; fi
for r in 0-300 300-700 700-1008 1008-1440; do node "$here/capture.mjs" "$frames" "$work/edit" --range $r --dpr $dpr & pids="$pids $!"; done
for p in $pids; do wait "$p"; done
# lens character: a hairline colour fringe, light fall-off and fine moving grain
ffmpeg -v error -y -framerate 24 -i "$work/edit/%04d.jpg" $sound \
  -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv444p,chromashift=cbh=-$fringe:crh=$fringe,eq=gamma=1.07,vignette=angle=PI/11,noise=c0s=5:c0f=t+u,format=yuv420p" \
  -c:v libx264 -preset medium $rate -aq-mode 3 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  $audio -movflags +faststart "$out"
