#!/bin/bash
# Trae los modelos de una ejecucion (id) y los convierte: taller/trae.sh <id> [solo]
cd /home/claude/wc; mkdir -p /tmp/glb
git fetch -q --depth=1 origin +refs/heads/arte-rig-$1:refs/remotes/origin/r$1 && git archive origin/r$1 | tar x -C /tmp/glb
cd /home/claude/apagon
for f in /tmp/glb/rig/ap${2}_${3:-*}.glb; do
	k=$(basename $f .glb); k=${k#ap${2}_}; [ -f m/$k.glb ] && continue
	case $k in
		h_*) python3 taller/exporta.py persona $f m/$k.glb 6000 1024 hombre;;
		m_*) REF=/tmp/ref/$k.png python3 taller/exporta.py persona $f m/$k.glb 4000 512 monstruo;;
		b_*) GAMMA=${2:+1.6} python3 taller/exporta.py cosa $f m/$k.glb 3200 512;;
		c_generador) python3 taller/exporta.py cosa $f m/$k.glb 6000 1024;;
		a_*) python3 taller/exporta.py cosa $f m/$k.glb 1800 512;;
		c_casa|c_coche|c_bloque|c_refugio|c_noria|c_comercio|c_taller|c_cabana) python3 taller/exporta.py cosa $f m/$k.glb 5000 1024;;
		*) python3 taller/exporta.py cosa $f m/$k.glb 2600 512;;
	esac 2>&1 | grep -E "^OK|ancho|Error|Trace|sin peso" | tr '\n' ' '; echo
done
