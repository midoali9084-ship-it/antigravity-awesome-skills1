#!/usr/bin/env bash
# يخفّف مضلعات النماذج بعد build_models.py. الاستخدام: npm run models:simplify
set -euo pipefail
cd "$(dirname "$0")/../public/models"
while read -r n r e; do npx gltf-transform weld "$n.glb" "/tmp/$n.w.glb"; npx gltf-transform simplify "/tmp/$n.w.glb" "$n.glb" --ratio "$r" --error "$e"; done <<'L'
onions .22 .004
potatoes .3 .004
carrots .3 .004
powder_a .4 .003
powder_b .4 .003
powder_c .4 .003
car .45 .001
assistant .5 .001
cup .4 .001
gate .5 .001
jug .5 .001
jerrycan .5 .001
machine .6 .001
juice .5 .001
scale .6 .001
classroom .6 .001
L
