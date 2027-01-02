shader_type canvas_item;
uniform float blanco = 0.0;
uniform float muerto = 0.0;
uniform float negro = 0.0;
void fragment() {
	vec4 c = COLOR;
	float g = dot(c.rgb, vec3(0.3, 0.55, 0.15));
	float rojo = clamp((c.r - 1.7 * max(c.g, c.b)) * 6.0, 0.0, 1.0);
	vec3 m = mix(vec3(g * 0.55, g * 0.66, g * 0.78) + vec3(0.015, 0.03, 0.045), vec3(0.15, 0.95, 0.85) * (0.35 + c.r), rojo);
	c.rgb = mix(c.rgb, m, muerto);
	c.rgb = mix(c.rgb, vec3(1.0, 0.97, 0.95), blanco);
	c.rgb = mix(c.rgb, vec3(0.0, 0.0, 1.0), negro);
	COLOR = c;
}
