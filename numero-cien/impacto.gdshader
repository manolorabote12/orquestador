shader_type canvas_item;
uniform sampler2D pantalla : hint_screen_texture, filter_linear;
void fragment() {
	vec3 c = texture(pantalla, SCREEN_UV).rgb;
	float l = max(c.r, max(c.g, c.b) * 1.05);
	vec3 o = mix(vec3(0.60, 0.02, 0.07), vec3(0.97, 0.95, 0.93), step(0.34, l));
	if (c.b > 0.75 && c.r < 0.25 && c.g < 0.25) { o = vec3(0.02, 0.01, 0.02); }
	COLOR = vec4(o, 1.0);
}
