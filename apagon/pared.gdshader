shader_type spatial;
render_mode specular_disabled;
// Paredes de casa de munecas: papel pintado por fuera del suelo y tapa de tinta arriba.
uniform sampler2D tex : source_color, filter_linear_mipmap, repeat_enable;
uniform vec4 tinte : source_color = vec4(1.0);
varying vec3 mundo;
varying vec3 cara;

void vertex() {
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	cara = NORMAL;
}

void fragment() {
	vec2 p = abs(cara.x) > 0.5 ? mundo.zy : mundo.xy;
	vec3 c = texture(tex, vec2(p.x, -p.y) * 0.4).rgb * tinte.rgb;
	c *= mix(0.55, 1.0, smoothstep(0.0, 0.5, mundo.y));
	ALBEDO = cara.y > 0.5 ? vec3(0.02, 0.018, 0.022) : c;
	ROUGHNESS = 1.0;
}

void light() {
	float d = dot(NORMAL, LIGHT);
	DIFFUSE_LIGHT += smoothstep(-0.05, 0.12, d) * ATTENUATION * LIGHT_COLOR / PI;
}
