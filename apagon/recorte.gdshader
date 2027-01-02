shader_type spatial;
render_mode cull_disabled, specular_disabled;
// Recortes de papel del paisaje. Se mecen con el viento.
uniform sampler2D tex : source_color, filter_linear_mipmap;
uniform float brilla = 0.0;
uniform float mece = 1.0;
uniform float viento = 0.25;

void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	VERTEX.x += sin(TIME * 2.6 + w.x * 1.3 + w.z) * 0.16 * VERTEX.y * mece * (0.25 + viento);
	NORMAL = vec3(0.0, 1.0, 0.0);
}

void fragment() {
	vec4 c = texture(tex, UV);
	ALBEDO = c.rgb;
	EMISSION = c.rgb * brilla * 0.55;
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = 0.5;
	ROUGHNESS = 1.0;
}
