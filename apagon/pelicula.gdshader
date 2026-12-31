shader_type canvas_item;
// Pelicula vieja: grano, rayas, motas y esquinas oscuras. No lee la pantalla: apenas gasta.
uniform float fuerza = 1.0;

float azar(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void fragment() {
	float q = floor(TIME * 14.0);
	vec2 px = floor(FRAGCOORD.xy / 2.0);
	float g = azar(px * 0.013 + fract(q * 0.317)) - 0.5;
	vec2 c = UV - 0.5;
	float v = smoothstep(0.38, 0.86, length(c * vec2(1.05, 1.0)) + 0.012 * azar(vec2(q, 2.0)));
	float raya = step(0.86, azar(vec2(floor(q / 5.0), 3.0))) * step(abs(UV.x - azar(vec2(floor(q / 5.0), 9.0))), 0.0007);
	vec2 m = vec2(azar(vec2(q, 5.0)), azar(vec2(q, 6.0)));
	float mota = step(0.8, azar(vec2(q, 7.0))) * step(length((UV - m) * vec2(1.8, 1.0)), 0.004);
	float cl = raya * 0.22 + mota * 0.5 + max(g, 0.0) * 0.05;
	float os = v * 0.55 + max(-g, 0.0) * 0.09;
	float a = clamp(cl + os, 0.0, 1.0) * fuerza;
	COLOR = vec4(vec3(0.93, 0.85, 0.66) * cl / max(cl + os, 0.001), a);
}
