mkdir -p sal; P=com.orquestador.apagon
adb install -r p.apk; adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null
for i in $(seq 1 ${VUELTAS:-45}); do
	sleep 12
	[ $((i % 3)) = 0 ] && adb exec-out screencap -p > sal/c_$(printf %03d $i).png
	adb shell dumpsys meminfo $P 2>/dev/null | grep -E "TOTAL PSS|Graphics|Native Heap" | tr '\n' ' ' >> sal/memoria.txt; echo >> sal/memoria.txt
	if [ -z "$(adb shell pidof $P)" ]; then echo "MUERTO en la vuelta $i" >> sal/estado.txt; break; fi
done
adb logcat -d > /tmp/log.txt; grep -E "godot|DEBUG|libc|AndroidRuntime|lowmemory|ActivityManager.*apagon" /tmp/log.txt | tail -400 > sal/registro.txt
for f in sal/*.png; do convert $f -resize 900x $f.jpg 2>/dev/null && rm $f; done
true
