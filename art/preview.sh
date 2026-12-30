#!/bin/sh
# art/preview.sh <scene> <out folder> <width> <samples>
"/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b --factory-startup -P art/render.py -- "$1" "$2" "$3" "$4" 2>&1 | grep -E "ANCHOR|BUILT|RENDERED|PASSES|Error|error|File \"|line " | grep -v CUEW
python art/finish.py "$2/$1.npz" "$2/$1.png"
