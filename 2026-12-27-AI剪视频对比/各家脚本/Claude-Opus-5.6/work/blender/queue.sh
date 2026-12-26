#!/bin/bash
# wait for matting, then render every shot at full quality on the GPU
cd .
until grep -q "^done" work/logs/matte.log; do sleep 5; done
for s in ${@:-A D B I E F G H J}; do echo "== $s $(date +%T)"; work/blender/bl.sh shot_$s.py -res 100 -samples 64 -dev gpu > work/logs/render_$s.log 2>&1; echo "rc=$? n=$(ls work/renders/$s | wc -l)"; done
echo ALLDONE $(date +%T)
