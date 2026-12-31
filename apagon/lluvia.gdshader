shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
// Gotas o copos: cada uno guarda su sitio al azar y cae en bucle alrededor de la camara.
uniform float nieve = 0.0;
uniform float sesgo = 0.2;
uniform vec3 centro;
uniform vec4 color : source_color = vec4(0.7, 0.8, 0.86, 0.45);
varying float cerca;

void vertex() {
	vec3 azar = MODEL_MATRIX[3].xyz - centro;
	float v = mix(17.0, 2.6, nieve) * (0.8 + 0.4 * azar.x);
	float y = 11.0 - mod(azar.y * 11.0 + TIME * v, 11.0);
	vec3 p = vec3((azar.x - 0.5) * 30.0, y, (azar.z - 0.5) * 22.0);
	p.x += (11.0 - y) * sesgo + nieve * sin(TIME * 1.4 + azar.z * 30.0) * 0.5;
	p.x = mod(p.x + 15.0, 30.0) - 15.0;
	vec2 tam = mix(vec2(0.03, 0.95), vec2(0.1, 0.1), nieve);
	vec3 der = INV_VIEW_MATRIX[0].xyz;
	vec3 arr = mix(normalize(vec3(-sesgo, 1.0, 0.0)), INV_VIEW_MATRIX[1].xyz, nieve);
	vec3 w = centro + p + der * VERTEX.x * tam.x + arr * VERTEX.y * tam.y;
	POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(w, 1.0);
	cerca = smoothstep(0.0, 1.5, y) * smoothstep(5.0, 8.0, distance(w, CAMERA_POSITION_WORLD));
}

void fragment() {
	float r = mix(1.0, step(length(UV - 0.5), 0.5), nieve);
	ALBEDO = color.rgb;
	ALPHA = color.a * r * cerca;
}
