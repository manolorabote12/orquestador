extends SceneTree
## godot --path . -s prueba.gd -- --bot [--fotos=carpeta] [--seg=90]
var j: Node
var f := 0
var fotos := ""
var seg := 60.0
func _initialize() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--fotos="): fotos = a.substr(8)
		if a.begins_with("--seg="): seg = float(a.substr(6))
	j = load("res://juego.tscn").instantiate()
	root.add_child(j)
func _process(_d: float) -> bool:
	f += 1
	## Dibuja solo para la foto (necesita --fixed-fps).
	if fotos != "": RenderingServer.render_loop_enabled = f % 12 >= 10 or f % 12 == 0
	if fotos != "" and f % 12 == 0: root.get_texture().get_image().save_jpg("%s/%05d.jpg" % [fotos, f], 0.9)
	if j.reloj > seg:
		print("FIN ", j.registro, " muertes ", j.muertes, " bajas ", j.bajas, " vuelta ", j.vuelta, " estado ", j.estado, " vida ", j.hero.vida, " extra ", j.hero.dano_extra, " fotogramas ", f)
		return true
	return false
