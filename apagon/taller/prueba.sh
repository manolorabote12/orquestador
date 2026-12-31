#!/bin/bash
# Partida del robot sin pantalla: taller/prueba.sh [dias]
cd "$(dirname "$0")/.."; G=${GODOT:-/tmp/godot/Godot_v4.6.3-stable_linux.x86_64}
$G --headless --import . 2>&1 | grep -A2 -E "SCRIPT ERROR|SHADER ERROR" | head -20
timeout ${T:-300} $G --headless --path . --fixed-fps 30 --audio-driver Dummy -- --bot=${1:-5} > /tmp/bot.txt 2>&1
grep -E "BOT|SCRIPT ERROR|at: .*res://" /tmp/bot.txt | awk '!v[$0]++' | cut -c1-330 | head -${L:-60}
