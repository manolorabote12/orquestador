"""Una de cada: encarga un ejemplo de cada formato a una cuenta (sin cobro) o revisa cómo van. Ver una_de_cada.yml."""
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request

URL = os.environ["SUPABASE_URL"].rstrip("/")
K = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
H = {"apikey": K, "Authorization": "Bearer " + K, "Content-Type": "application/json", "User-Agent": "Orquestador/1.0"}

## Encargos de ejemplo: lo que escribiría un cliente, con la entrevista que manda la app.
ENCARGOS = {
	"juego": ("Un pequeño robot repartidor que salta entre tejados de un pueblo blanco andaluz y esquiva gatos y macetas", None),
	"web": ("Tienda online de mi taller de cerámica artesana en Granada: tazas, platos y jarrones hechos a mano. Quiero que se "
		"puedan comprar desde el móvil y que también la entiendan los turistas.", {"nombre": "Barro Lento", "tipo": "Tienda online",
		"accion": "Comprar", "estilo": "Natural y orgánico", "extras": "Galería, Carrito de compra, Preguntas frecuentes",
		"idiomas": "Español, Inglés", "datos": "WhatsApp 600 123 456 · Calle Cerrajeros 3, Granada · Envíos a toda España en 48-72 h"}),
	"app": ("Una app para controlar el consumo de luz de mi casa: apunto las lecturas del contador, veo cuánto gasto al mes según "
		"mi tarifa y me pone retos para ahorrar energía con puntos y logros.", {"nombre": "Vatio", "tipo": "Energía y consumo",
		"para_quien": "Cualquiera", "datos": "Cada uno lo suyo (privado)", "extras": "Gamificación (puntos, rachas, logros), "
		"Gráficas y estadísticas, Modo oscuro, Exportar a Excel (CSV)", "estilo": "Tecnológico"}),
	"flujo": ("Cuando alguien rellene el formulario de presupuesto de mi web de reformas, que me llegue un resumen por correo con "
		"lo importante y le conteste al cliente dándole las gracias.", {"cuando": "Llega un formulario", "llega": "Correo"}),
	"cancion": ("Una rumba alegre sobre el pan que hacía mi abuela, que amasaba cantando cada mañana en Albuñán",
		{"genero": "Rumba flamenca", "voz": "Mujer", "animo": "Alegre", "idioma": "Español"}),
	"video": ("Por qué el pan de masa madre sienta mejor que el pan industrial: curiosidades y ciencia explicadas fácil",
		{"donde": "YouTube (horizontal)", "tipo": "Curiosidades", "duracion": "1-2 min", "imagen": "Ilustración", "voz": "Mujer",
		"tono": "Cercano", "idioma": "Español"}),
	"libro": ("Un cuento para dormir de una lechuza que tiene miedo a la oscuridad y aprende que la noche está llena de amigos",
		{"edad": "3-5 años", "tema": "Miedos", "imagen": "Acuarela", "idioma": "Español", "voz": "Mujer", "protagonista": "Una lechuza pequeña llamada Uli"}),
	"comic": ("Un repartidor en bici descubre que su mochila térmica viaja en el tiempo y cada pedido le lleva a otra época",
		{"publico": "Todos los públicos", "genero": "Aventura", "imagen": "Cómic europeo", "largo": "Corto (4 páginas)", "idioma": "Español"}),
	"obra": ("Guía práctica para empezar a invertir poco a poco en fondos indexados sin ser experto: qué son, errores típicos y "
		"cómo empezar con 50 euros al mes", {"tipo": "Guía práctica", "genero": "Finanzas personales", "publico": "Adultos",
		"tono": "Cercano", "largo": "Corto (3-6 capítulos)", "idioma": "Español"}),
	"podcast": ("Charla sobre trucos para ahorrar en la factura de la luz en casa: tarifas, horarios y electrodomésticos",
		{"tipo": "Divulgación", "tono": "Cercano", "voces": "Mujer y hombre", "duracion": "3-5 min", "idioma": "Español"}),
	"arte": ("Póster para la fiesta del pan del pueblo, con hogazas, espigas y una plaza blanca al atardecer",
		{"tipo": "Póster o cartel", "plataformas": "Pack para todas las redes", "estilo": "Ilustración digital", "colores": "Cálidos",
		"texto": "FIESTA DEL PAN · 12 DE MAYO", "papel": "A3"}),
}


def pedir(metodo, ruta, cuerpo=None):
	req = urllib.request.Request(URL + ruta, method=metodo, headers=H, data=json.dumps(cuerpo).encode() if cuerpo is not None else None)
	with urllib.request.urlopen(req, timeout=60) as r:
		t = r.read().decode()
		return json.loads(t) if t.strip() else None


def rpc(nombre, args):
	return pedir("POST", "/rest/v1/rpc/" + nombre, args)


def despertar():
	hr = {"Authorization": "Bearer " + os.environ["RUNPOD_API_KEY"], "Content-Type": "application/json", "User-Agent": "Orquestador/1.0"}
	eps = json.loads(urllib.request.urlopen(urllib.request.Request("https://rest.runpod.io/v1/endpoints", headers=hr), timeout=60).read() or b"[]") or []
	eps = eps if isinstance(eps, list) else eps.get("data", [])
	fab = next((e["id"] for e in eps if e.get("name") == "orq-fabrica"), "")
	if fab:
		for _ in range(3):  # varias a la vez: cada trabajador de la fábrica coge un encargo
			urllib.request.urlopen(urllib.request.Request(f"https://api.runpod.ai/v2/{fab}/run", method="POST",
				data=json.dumps({"input": {"despertar": "una_de_cada"}}).encode(), headers=hr), timeout=60).read()


def main() -> int:
	correo = os.environ["CORREO"].strip()
	if os.environ["ACCION"] == "encargar":
		pedidos = [f.strip() for f in os.environ.get("FORMATOS", "").split(",") if f.strip()] or list(ENCARGOS)
		malos = [f for f in pedidos if f not in ENCARGOS]
		if malos:
			print(f"::error::No conozco {malos}; valen: {', '.join(ENCARGOS)}")
			return 1
		for f in pedidos:
			idea, entrevista = ENCARGOS[f]
			try:
				if f == "juego":
					job = rpc("regalar_juego", {"p_correo": correo, "p_idea": idea})
				else:
					job = rpc("regalar_creacion", {"p_correo": correo, "p_formato": f, "p_idea": idea, "p_entrevista": entrevista,
						"p_estudio": os.environ.get("ESTUDIO") or None})
				print(f"::notice::{f}: encargado ({job})")
			except urllib.error.HTTPError as e:
				print(f"::error::{f}: {e.read().decode()[:300]}")
				return 1
		try:
			despertar()
		except Exception as e:  # noqa: BLE001 - el reloj de la base despierta la fábrica cada 15 minutos igualmente
			print(f"::warning::No pude despertar la fábrica ahora ({e}); el reloj lo hará en menos de 15 minutos.")
		print("::notice::Encargado. Vuelve a lanzarlo con «revisar» en una hora para ver cómo va cada uno.")
		return 0
	desde = os.environ.get("DESDE") or (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=12)).isoformat()
	filas = rpc("estado_una_de_cada", {"p_correo": correo, "p_desde": desde}) or []
	total = 0.0
	mal = 0
	print(f"{'formato':9} {'estado':8} {'min':>5} {'coste':>7}  lo último")
	for x in filas:
		usd = float(x.get("provider_cost_usd") or 0)
		total += usd
		mal += x["status"] == "failed"
		minutos = (x.get("segundos") or 0) / 60
		extra = x.get("error") if x["status"] == "failed" else x.get("ultimo")
		print(f"{x['formato']:9} {x['status']:8} {minutos:5.0f} {usd:6.2f}$  {str(extra or '')[:110]}")
		(print if x["status"] != "failed" else lambda m: print("::error::" + m))(
			f"::notice::{x['formato']} ({x.get('estudio') or 'normal'}): {x['status']}, {minutos:.0f} min, {usd:.2f} $"
			if x["status"] != "failed" else f"{x['formato']}: {str(x.get('error'))[:300]}")
	print(f"::notice::Total: {len(filas)} encargos, {total:.2f} $, {mal} fallidos")
	return 1 if mal else 0


if __name__ == "__main__":
	sys.exit(main())
