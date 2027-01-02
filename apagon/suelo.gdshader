shader_type spatial;
render_mode specular_disabled;
uniform sampler2D uno : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D dos : source_color, filter_linear_mipmap, repeat_enable;
uniform vec4 tinte : source_color = vec4(1.0);
uniform float mezcla = 0.4;
uniform float lado = 17.0;
uniform vec2 semilla = vec2(0.0);
uniform sampler2D calzada : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D acera : source_color, filter_linear_mipmap, repeat_enable;
// 0 nada, 1 calles en cruz, 2 sendero
uniform int via = 0;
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
	if (via == 1) {
		// Distancia al eje de la calle mas cercana; el borde tiembla un poco, como dibujado a mano.
		vec2 ce = vec2(mod(mundo.x + 15.0, 30.0) - 15.0, mod(mundo.z + 19.0, 30.0) - 15.0);
		float bx = abs(ce.x);
		float bz = abs(ce.y);
		float d = min(bx, bz) + (ruido(p * 1.6) - 0.5) * 0.16;
		vec3 ac = texture(acera, p * 0.16).rgb * 0.82;
		vec3 ca = texture(calzada, p * 0.1).rgb * 0.8;
		c = mix(ac, c, smoothstep(4.95, 5.0, d));
		c = mix(ca, c, smoothstep(3.3, 3.35, d));
		float tinta = smoothstep(0.09, 0.03, abs(d - 3.32)) + 0.7 * smoothstep(0.07, 0.02, abs(d - 4.97));
		float largo = bx < bz ? mundo.z : mundo.x;
		float cruce = step(max(bx, bz), 4.2);
		float raya = step(min(bx, bz), 0.1) * step(fract(largo * 0.33), 0.55) * (1.0 - cruce) * step(0.28, ruido(p * 3.0));
		// Paso de cebra gastado en cada boca del cruce.
		float otro = max(bx, bz);
		float cebra = step(3.6, otro) * step(otro, 5.2) * step(d, 2.9) * step(fract((bx < bz ? mundo.x : mundo.z) * 0.9), 0.5) * step(0.32, ruido(p * 2.6));
		c = mix(c, vec3(0.85, 0.8, 0.66), clamp(raya + cebra, 0.0, 1.0) * 0.75);
		c = mix(c, vec3(0.02), clamp(tinta, 0.0, 1.0) * 0.8 * (1.0 - cruce));
	} else if (via == 2) {
		float eje = sin(mundo.z * 0.24) * 3.0 * smoothstep(40.0, 30.0, mundo.z);
		float d = abs(mundo.x - eje) + (ruido(p * 0.9) - 0.5) * 1.3;
		vec3 ca = texture(calzada, p * 0.12).rgb * 1.12;
		c = mix(ca, c, smoothstep(1.5, 1.75, d));
		c = mix(c, vec3(0.03), smoothstep(0.1, 0.02, abs(d - 1.62)) * 0.55 * step(0.4, ruido(p * 2.0)));
	}
	// Sombra grande e irregular, y mas negro hacia fuera del mapa.
	c *= mix(0.72, 1.12, ruido(p * 0.09 + 7.0));
	float fuera = max(abs(mundo.x), abs(mundo.z)) - lado;
	c *= mix(1.0, 0.25, smoothstep(-1.0, 8.0, fuera));
	ALBEDO = c * tinte.rgb;
	ROUGHNESS = 1.0;
}
