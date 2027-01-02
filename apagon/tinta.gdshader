shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled;
// Contorno de tinta: la malla se hincha en pantalla y se ve solo por detras. Tiembla ocho veces por segundo.
uniform float grosor = 3.0;
uniform float disuelve = 0.0;
uniform float paso = 0.0;
uniform float fase = 0.0;
uniform float aleteo = 0.0;
uniform float alto = 1.0;
uniform float hueco = 0.0;
uniform float mece = 0.0;
uniform float viento = 0.25;

void vertex() {
	float bajo = clamp(1.0 - VERTEX.y / (alto * 0.45), 0.0, 1.0);
	float lado = sign(VERTEX.x) * sign(VERTEX.z);
	VERTEX.z += sin(fase + lado * 1.57) * bajo * paso * alto;
	VERTEX.y += max(0.0, cos(fase + lado * 1.57)) * bajo * paso * alto * 0.5;
	VERTEX.x += sin(fase * 0.5 + VERTEX.y * 2.0) * paso * 0.12 * alto;
	VERTEX.y += sin(fase * 2.0) * abs(VERTEX.x) * aleteo;
	float hm = mece * viento * VERTEX.y * VERTEX.y;
	VERTEX.x += (sin(TIME * 1.7 + NODE_POSITION_WORLD.x) * 0.05 + 0.03) * hm;
	VERTEX.z += sin(TIME * 2.3 + NODE_POSITION_WORLD.z) * 0.03 * hm;
	vec4 c = PROJECTION_MATRIX * MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	vec2 n = (PROJECTION_MATRIX * vec4(normalize(MODELVIEW_NORMAL_MATRIX * NORMAL), 0.0)).xy;
	float q = floor(TIME * 8.0);
	float t = 0.75 + 0.5 * fract(sin(dot(floor(VERTEX.xy * 9.0) + q, vec2(12.98, 78.23))) * 43758.5);
	// Mas fino cuanto mas lejos, y proporcional a la altura de la pantalla.
	float g = grosor * t * clamp(15.0 / c.w, 0.5, 1.4) * VIEWPORT_SIZE.y / 720.0;
	if (PROJECTION_MATRIX[3][3] > 0.5) {
		// La foto del mapa, desde arriba: linea finisima.
		g = 0.55;
	}
	c.xy += normalize(n + vec2(0.00001)) * g * 2.0 / VIEWPORT_SIZE * c.w;
	POSITION = c;
}

void fragment() {
	vec2 tr = floor(mod(FRAGCOORD.xy, 4.0));
	float um = fract((tr.x * 0.25 + mod(tr.y * 2.0 + floor(tr.x * 0.5), 4.0) * 0.0625) + tr.y * 0.3125);
	if (um < hueco || disuelve > 0.05) {
		discard;
	}
	ALBEDO = vec3(0.012, 0.01, 0.014);
}
