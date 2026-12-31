shader_type spatial;
render_mode specular_disabled;
uniform sampler2D uno : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D dos : source_color, filter_linear_mipmap, repeat_enable;
uniform vec4 tinte : source_color = vec4(1.0);
uniform float mezcla = 0.4;
uniform float lado = 17.0;
uniform vec2 semilla = vec2(0.0);
varying vec3 mundo;

float azar(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float ruido(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + vec2(1.0, 1.0)), f.x), f.y);
}

void vertex() {
	mundo = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = mundo.xz + semilla;
	float n = ruido(p * 0.16) * 0.65 + ruido(p * 0.55) * 0.25 + ruido(p * 2.3) * 0.1;
	vec3 a = texture(uno, p * 0.105).rgb;
	vec3 b = texture(dos, p.yx * 0.092 + 0.37).rgb;
	vec3 c = mix(a, b, smoothstep(1.0 - mezcla - 0.06, 1.0 - mezcla + 0.06, n));
	// Sombra grande e irregular, y mas negro hacia fuera del mapa.
	c *= mix(0.72, 1.12, ruido(p * 0.09 + 7.0));
	float fuera = max(abs(mundo.x), abs(mundo.z)) - lado;
	c *= mix(1.0, 0.25, smoothstep(-1.0, 8.0, fuera));
	ALBEDO = c * tinte.rgb;
	ROUGHNESS = 1.0;
}
