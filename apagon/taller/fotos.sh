#!/bin/bash
export GALLIUM_OVERRIDE_CPU_CAPS=avx
# Fotos de una partida del robot: taller/fotos.sh <dias> <carpeta>
cd "$(dirname "$0")/.."; G=${GODOT:-/tmp/godot/Godot_v4.6.3-stable_linux.x86_64}; mkdir -p $2
$G --headless --import . 2>&1 | grep -A2 -E "SCRIPT ERROR|SHADER ERROR" | head
timeout ${T:-400} xvfb-run -a -s "-screen 0 1560x720x24" $G --path . --rendering-driver opengl3 --resolution 1560x720 --fixed-fps 30 --audio-driver Dummy -- --bot=$1 --fotos=$2 > /tmp/bot.txt 2>&1
grep -E "SCRIPT ERROR|SHADER|at: .*res://|FIN" /tmp/bot.txt | awk '!v[$0]++' | head -20
