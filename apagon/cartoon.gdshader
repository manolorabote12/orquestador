shader_type spatial;
render_mode specular_disabled, cull_back;
// Cartoon oscuro: luz en dos tonos, borde claro y zonas pintadas que brillan solas en la noche.
uniform sampler2D tex : source_color, filter_linear_mipmap;
uniform vec4 tinte : source_color = vec4(1.0);
uniform float brillo = 0.0;
uniform float golpe = 0.0;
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
}

void fragment() {
	// Trama de puntos para ver al personaje cuando algo lo tapa.
	vec2 tr = floor(mod(FRAGCOORD.xy, 4.0));
	float um = fract((tr.x * 0.25 + mod(tr.y * 2.0 + floor(tr.x * 0.5), 4.0) * 0.0625) + tr.y * 0.3125);
	if (um < hueco) {
		discard;
	}
	vec3 c = texture(tex, UV).rgb * tinte.rgb;
	float ruido = fract(sin(dot(floor(UV * 90.0), vec2(12.98, 78.23))) * 43758.5);
	if (ruido < disuelve) {
		discard;
	}
	float mx = max(c.r, max(c.g, c.b));
	float mn = min(c.r, min(c.g, c.b));
	float vivo = smoothstep(0.55, 0.95, mx) * smoothstep(0.35, 0.8, (mx - mn) / max(mx, 0.01));
	ALBEDO = mix(c, vec3(1.0), golpe);
	EMISSION = c * vivo * brillo + vec3(golpe) * 0.6 + vec3(0.4, 0.8, 1.0) * step(ruido, disuelve + 0.08) * step(0.01, disuelve) * 1.5;
	ROUGHNESS = 1.0;
}

void light() {
	// Luz casi plana, como un fondo pintado: la textura ya trae sus sombras. Solo un corte suave de tinta.
	float d = dot(NORMAL, LIGHT);
	float t = 0.62 + 0.38 * smoothstep(-0.12, 0.1, d);
	DIFFUSE_LIGHT += t * ATTENUATION * LIGHT_COLOR / PI;
}
