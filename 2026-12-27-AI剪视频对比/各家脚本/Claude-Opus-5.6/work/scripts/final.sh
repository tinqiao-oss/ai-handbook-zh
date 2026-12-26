#!/bin/bash
# full build: tracks -> overlay data -> overlays -> composite -> mux
cd .; set -e
for s in "A 209" "B 131" "D 109" "E 146" "F 132" "G 132" "H 73" "I 296" "J 196"; do set -- $s; n=$(ls work/renders/$1 | wc -l); [ $n -eq $2 ] || { echo "shot $1 has $n of $2 frames"; exit 1; }; done
.venv/Scripts/python.exe work/scripts/timeline.py > /dev/null; .venv/Scripts/python.exe work/scripts/overlay_data.py
rm -rf work/ov; node comp/render_ov.mjs work/ov 4 0-1843 | tail -1; echo "overlays $(ls work/ov | wc -l)"
work/venv2/Scripts/python.exe work/scripts/compose.py --range 0 1843 --video work/out/full.mp4 | tail -2
.venv/Scripts/python.exe work/scripts/mix.py | tail -4
ffmpeg -v error -y -i work/out/full.mp4 -i work/audio/mix.wav -map 0:v -map 1:a -t 61.43333 -c:v libx264 -preset slow -crf 16 -profile:v high -level 4.2 -pix_fmt yuv420p -g 60 -maxrate 24M -bufsize 36M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0 -c:a aac -b:a 256k -ar 48000 -movflags +faststart work/out/final_new.mp4
echo BUILD_OK $(date +%T)
