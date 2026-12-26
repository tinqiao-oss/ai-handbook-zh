#!/bin/bash
R=.
export BLENDER_USER_RESOURCES="$(cygpath -w $R/work/blender/user)"
S=$1; shift
"$R/tools/blender/blender-4.5.18-windows-x64/blender.exe" -b --factory-startup --python-exit-code 7 -P "$(cygpath -w $R/work/blender/$S)" -- "$@" 2>&1 | grep -vE "^(Fra:|Saved:| Time:|Blender |$)|Color management|Read prefs" 
