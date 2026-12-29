extends SceneTree
## Convierte dibujos a .etx: ETC2 con mipmaps comprimido con zstd (poca memoria grafica y poco sitio en el movil).
func _init() -> void:
	ProjectSettings.set_setting("compression/formats/zstd/compression_level", 19)
	ProjectSettings.set_setting("compression/formats/zstd/long_distance_matching", true)
	var l: PackedStringArray = FileAccess.get_file_as_string(OS.get_environment("LISTA")).split("\n", false)
	var tot: int = 0
	for f: String in l:
		var im: Image = Image.load_from_file(f)
		im.convert(Image.FORMAT_RGBA8); im.fix_alpha_edges()
		im = im.get_region(Rect2i(0, 0, im.get_width(), im.get_height()))
		var w: int = im.get_width(); var h: int = im.get_height()
		im.generate_mipmaps()
		im.compress(Image.COMPRESS_ETC2, Image.COMPRESS_SOURCE_GENERIC)
		var d: PackedByteArray = im.get_data()
		var c: PackedByteArray = d.compress(FileAccess.COMPRESSION_ZSTD)
		var o: FileAccess = FileAccess.open(f.get_basename() + ".etx", FileAccess.WRITE)
		for v: int in [0x31585445, im.get_width(), im.get_height(), im.get_format(), 1 if im.has_mipmaps() else 0, d.size()]: o.store_32(v)
		o.store_buffer(c); o.close(); tot += c.size()
		if im.get_width() != w or im.get_height() != h: print("CAMBIA ", f, " ", w, "x", h, " -> ", im.get_size())
	print("ETX ", l.size(), " MB ", tot / 1e6)
	quit()
