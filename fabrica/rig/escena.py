"""Dibuja el personaje posado como un sprite pintado: luz calida de frente, contraluz frio y contorno suave."""
import math, numpy as np, bpy

def preparar(ob, lado=300, esc=1.35, ang=292, muestras=20, centro=.5):
	s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = muestras; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.cycles.pixel_filter_type = "GAUSSIAN"
	s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = lado; s.view_settings.view_transform = "Standard"; s.render.use_persistent_data = False; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
	w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.62, .7, .85, 1); bg.inputs[1].default_value = .85
	r = math.radians(ang); cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = esc; co = bpy.data.objects.new("c", cam); s.collection.objects.link(co); s.camera = co
	inc = .06; co.location = (math.sin(r) * 4, -math.cos(r) * 4, centro + 4 * math.tan(inc)); co.rotation_euler = (math.pi / 2 - inc, 0, r)
	def sol(az, el, fuerza, col, suave=.5):
		l = bpy.data.lights.new("s", "SUN"); l.energy = fuerza; l.color = col; l.angle = suave; o = bpy.data.objects.new("s", l); a = r + math.radians(az); o.rotation_euler = (math.pi / 2 - math.radians(el), 0, a); s.collection.objects.link(o)
	sol(38, 48, 3.6, (1, .93, .8)); sol(-150, 30, 3.0, (.75, .85, 1.0), .2); sol(165, 40, 1.8, (1, .85, .6), .2)
	bpy.context.view_layer.update(); mate(ob)

def mate(ob):
	for m in ob.data.materials:
		b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
		if b:
			for n_ in ("Metallic", "Roughness"):
				for l in list(b.inputs[n_].links): m.node_tree.links.remove(l)
			b.inputs["Metallic"].default_value = 0; b.inputs["Roughness"].default_value = .75; b.inputs["Specular IOR Level"].default_value = .25

def marco(p, margen=.05):
	"""Rectangulo de pantalla (0..1) que ocupa el personaje: solo se dibuja eso."""
	s = bpy.context.scene; co = s.camera; R = np.array(co.matrix_world.to_3x3()); q = (p - np.array(co.location)) @ R / co.data.ortho_scale + .5; return q[:, 0].min() - margen, q[:, 0].max() + margen, q[:, 1].min() - margen, q[:, 1].max() + margen

def foto(ruta, m=None):
	r = bpy.context.scene.render; r.filepath = ruta; r.use_border = m is not None; r.use_crop_to_border = False
	if m: r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (float(np.clip(x, 0, 1)) for x in m)
	bpy.ops.render.render(write_still=True)
