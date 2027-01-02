class_name Hojas
extends RefCounted
## Carga un atlas de animaciones: paginas y datos de cada fotograma.
var pag: Array[Texture2D] = []
var clips := {}
var esc := 1.0

static func leer(pre: String, n: int, e: float) -> Hojas:
	var h := Hojas.new()
	h.esc = e
	for i in n:
		h.pag.append(load("res://arte/%s%d.png" % [pre, i]))
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://arte/%s.json" % pre))
	for k in d:
		var c: Dictionary = d[k]
		c["d"] = float(c["f"].size()) / c["fps"] if c["b"] else float(c["f"].size() - 1) / c["fps"]
		if c["e"] != null:
			var ps := []
			for q in c["e"]:
				ps.append(PackedFloat32Array(q))
			c["e"] = ps
		h.clips[k] = c
	return h

func raiz(n: String, t: float) -> Vector2:
	var r = clips[n]["r"]
	if r == null:
		return Vector2.ZERO
	var x: float = clampf(t * clips[n]["fps"], 0.0, r.size() - 1.001)
	var i := int(x)
	var u := x - i
	return Vector2(lerpf(r[i][0], r[i + 1][0], u), lerpf(r[i][1], r[i + 1][1], u))
