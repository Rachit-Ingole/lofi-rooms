#!/bin/sh
# sh art/landing/make.sh <folder> [shelves...]: renders every shelf and its moving parts, two at a time. pack.py then turns them into the site's files.
# Each strip is: shelf, name, how many frames, and the part of the picture it covers (left,right,top,bottom).
OUT=$1; shift
BLENDER="/c/Program Files/Blender Foundation/Blender 5.1/blender.exe"
WIDTH=${WIDTH:-1920}
STRIPS="record spin 24 .49,.835,.44,.77
notes tick 6 .085,.24,.4,.74
mug bather 8 .57,.72,.385,.61
mug hand 12 .8,.985,.47,.82
phone left 8 .04,.2,.41,.72
phone right 8 .35,.51,.33,.63
door door 12 .4,.81,.27,.89
weather rain 6 .12,.45,.41,.66
weather bolt 1 .12,.45,.41,.66
weather fire 6 .4,.57,.55,.9
weather cat 8 .02,.13,.63,.89
awake tail 8 .36,.53,.58,.85
awake smile 1 .15,.39,.28,.48
awake full 1 .17,.36,.76,.95"

jobs_list() {
  for shelf in "$@"; do
    echo "$shelf $shelf 32 - -"
    echo "$STRIPS" | while read -r where name count piece; do
      [ "$where" = "$shelf" ] || continue
      f=0; while [ $f -lt $count ]; do echo "$shelf $shelf-$name-$f 16 $piece $name,$f,$count"; f=$((f + 1)); done
    done
  done
}

# Two at a time is as many as the computer runs well. Anything already rendered is skipped, so it can be stopped and started again.
export OUT BLENDER WIDTH
jobs_list ${@:-hero record notes mug phone door weather awake} | xargs -P 2 -L 1 sh -c '
  [ -f "$OUT/$1/$0.npz" ] && exit 0
  [ "$3" = - ] && set -- "$1" "$2" "" ""
  PATCH=$4 "$BLENDER" -b -t 9 --factory-startup -P art/render.py -- landing/$0 "$OUT/$1" $WIDTH $2 $3 > "$OUT/$1.txt" 2>&1
  [ -f "$OUT/$1/$0.npz" ] && echo "$1" || echo "$1 FAILED"'
echo ALL DONE
