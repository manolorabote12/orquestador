"""Receta «app» del Agente Estudio, sin IA (guion falso): datos -> app con orq.js -> bots de uso de dos personas.

- datos rechaza permisos no validos y guarda el bueno en libre/orq/config.json;
- no se puede escribir en libre/orq/;
- unos bots con un recorrido que falla lo detectan (y terminar se niega);
- con la app bien, los bots pasan (Ana crea una nota privada; Beto no la ve) y entrega;
- publicar deja orq.js, el panel de admin y la nube en config.json, y quita bots.json.

	python -m pruebas.prueba_estudio_app
"""

import json
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from apps import estudio_app  # noqa: E402
from libre import agente  # noqa: E402

INDEX = """<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notas Lua</title><meta name="description" content="Tus notas, en cualquier sitio."><link rel="stylesheet" href="styles.css">
<link rel="manifest" href="manifest.webmanifest"></head><body>
<header><h1>Notas Lua</h1><p id="quien">Sin cuenta</p></header>
<main>
<section id="acceso"><h2>Entra</h2>
<label for="correo">Correo</label><input id="correo" type="email">
<label for="clave">Contraseña</label><input id="clave" type="password">
<button id="registrarse">Crear cuenta</button><p id="msg" role="status"></p></section>
<section id="mias" hidden><h2>Tus notas</h2>
<label for="texto">Nueva nota</label><input id="texto"><button id="guardar">Guardar nota</button>
<ul id="lista"></ul><p id="vacio">Aún no tienes notas: escribe la primera.</p>
<button id="salir">Salir</button></section>
</main>
<script src="orq/supabase.js"></script><script src="orq/orq.js"></script><script src="app.js"></script></body></html>"""

APP_JS = """(async () => {
	const orq = await Orq.iniciar();
	const notas = orq.coleccion("notas");
	const $ = (id) => document.getElementById(id);
	async function pintar() {
		const u = orq.usuario;
		$("quien").textContent = u ? `Hola, ${u.nombre}` : "Sin cuenta";
		$("acceso").hidden = !!u; $("mias").hidden = !u;
		if (!u) return;
		const l = await notas.lista({ soloMios: true });
		$("lista").innerHTML = l.map(n => `<li>${n.texto.replace(/</g, "&lt;")}</li>`).join("");
		$("vacio").hidden = l.length > 0;
	}
	$("registrarse").onclick = async () => {
		try { await orq.registrarse($("correo").value, $("clave").value); } catch (e) { $("msg").textContent = e.message; }
	};
	$("guardar").onclick = async () => { await notas.crear({ texto: $("texto").value }); $("texto").value = ""; pintar(); };
	$("salir").onclick = () => orq.salir();
	orq.alCambiarUsuario(pintar);
	pintar();
})();"""

CSS = """body{font:18px/1.5 system-ui,sans-serif;margin:0;padding:20px;background:#fbf7f0;color:#222}
input,button{font:inherit;min-height:48px;width:100%;margin:6px 0;box-sizing:border-box}
li{padding:8px 0}"""

MANIFEST = json.dumps({"name": "Notas Lua", "short_name": "Notas", "start_url": "index.html", "display": "standalone",
	"background_color": "#fbf7f0", "theme_color": "#222222", "icons": []})

BOTS_MALOS = {"recorridos": [{"nombre": "pulsa algo que no existe", "pasos": [{"sesion": "ana"}, {"pulsar": "#no-existe"}]}]}
BOTS_BUENOS = {"recorridos": [
	{"nombre": "Ana se registra desde la pantalla", "pasos": [{"sesion": None}, {"ir": "index.html"}, {"escribir": ["#correo", "ana2@prueba.es"]},
		{"escribir": ["#clave", "secreto9"]}, {"pulsar": "#registrarse"}, {"ver": "text=Tus notas"}]},
	{"nombre": "Ana guarda una nota privada", "pasos": [{"sesion": "ana"}, {"ver": "text=Aún no tienes notas"},
		{"escribir": ["#texto", "Comprar harina"]}, {"pulsar": "#guardar"}, {"ver": "text=Comprar harina"}, {"captura": "nota_guardada"}]},
	{"nombre": "Beto no ve la nota de Ana", "pasos": [{"sesion": "beto"}, {"ver": "text=Tus notas"}, {"no_ver": "text=Comprar harina"}]},
	{"nombre": "Sin cuenta se ve el acceso", "pasos": [{"sesion": None}, {"ver": "#registrarse"}, {"no_ver": "#guardar"}]},
]}


def _uso(i: int, herramienta: str, **args) -> dict:
	return {"type": "tool_use", "id": f"a{i}", "name": herramienta, "input": args}


GUION = [
	[_uso(1, "datos", colecciones={"notas": {"leer": "secreto", "escribir": "propios"}})],
	[_uso(2, "datos", colecciones={"notas": {"titulo": "Notas", "leer": "propios", "escribir": "propios", "campos": {"texto": "texto"}}})],
	[_uso(3, "escribir", ruta="res://libre/orq/orq.js", contenido="// trampa")],
	[_uso(4, "escribir", ruta="res://libre/index.html", contenido=INDEX), _uso(5, "escribir", ruta="res://libre/app.js", contenido=APP_JS),
		_uso(6, "escribir", ruta="res://libre/styles.css", contenido=CSS), _uso(7, "escribir", ruta="res://libre/manifest.webmanifest", contenido=MANIFEST),
		_uso(8, "escribir", ruta="res://libre/bots.json", contenido=json.dumps(BOTS_MALOS))],
	[_uso(9, "probar", que="todo")],
	[_uso(10, "terminar", resumen="app", huella={"x": 1})],
	[_uso(11, "escribir", ruta="res://libre/bots.json", contenido=json.dumps(BOTS_BUENOS))],
	[_uso(12, "probar", que="todo")],
	[_uso(13, "terminar", titulo="Notas Lua", resumen="Notas privadas en la nube", huella={"estilo": "papel"})],
]


def main() -> int:
	fallos: list[str] = []

	def check(nombre: str, ok: bool, detalle: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({detalle})" if detalle and not ok else ""))
		if not ok:
			fallos.append(nombre)

	turno = {"n": 0}
	resultados: list = []

	def llamar(mensajes, gasto, modelo=None, sistema=None, herramientas=None):
		if turno["n"] == 0:
			check("usa el sistema y las herramientas de apps", sistema is estudio_app.SISTEMA_APP and herramientas is estudio_app.HERRAMIENTAS_APP)
		if len(mensajes) > 1 and isinstance(mensajes[-1]["content"], list):
			resultados.append(mensajes[-1]["content"])
		r = GUION[min(turno["n"], len(GUION) - 1)]
		turno["n"] += 1
		return {"content": r, "stop_reason": "tool_use"}

	agente._llamar = llamar
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "app"
		estudio_app.preparar(p, "Notas Lua")
		check("prepara orq.js y el panel", (p / "libre" / "orq" / "orq.js").exists() and (p / "libre" / "orq" / "admin.html").exists())
		e = estudio_app.EstudioApp(p, "una app de notas privadas", "Notas Lua", 3.0, Path(t) / "inf")
		inf = e.ejecutar()

		def texto(i: int) -> str:
			return " ".join(str(b.get("text", "")) for r in resultados[i] for c in [r.get("content")]
				for b in (c if isinstance(c, list) else [{"text": str(c)}]) if isinstance(b, dict))

		check("datos rechaza permisos raros", "NO guardado" in texto(0), texto(0)[:200])
		cfg = json.loads((p / "libre" / "orq" / "config.json").read_text(encoding="utf-8"))
		check("datos guarda el esquema", cfg["esquema"]["colecciones"]["notas"]["leer"] == "propios", str(cfg)[:200])
		check("no deja tocar orq/", "no se toca" in texto(2), texto(2)[:200])
		t1 = texto(4)
		check("los bots ven el fallo", "[APP_BOT] FALLO" in t1 and "no-existe" in t1, t1[-600:])
		check("terminar se niega", "Todavia no" in texto(5), texto(5)[:200])
		t2 = texto(7)
		check("bots limpios con la app bien", "== bots: BIEN" in t2 and t2.count("[APP_BOT] OK") == 4, t2[-900:])
		check("web limpia", "== web: BIEN" in t2, t2[:500])
		check("captura de los bots", (p / "build" / "libre_fotos" / "bot_nota_guardada.png").exists())
		check("entrega", inf["ok"], str(inf)[:300])
		dest = estudio_app.publicar(p, {"url": "https://x.supabase.co", "clave": "pub", "app_id": "11111111-1111-1111-1111-111111111111"})
		c2 = json.loads((dest / "orq" / "config.json").read_text(encoding="utf-8"))
		check("publicar pone la nube", c2["url"] == "https://x.supabase.co" and c2["app_id"].startswith("1111") and "notas" in c2["esquema"]["colecciones"])
		check("publicar lleva orq.js y admin", (dest / "orq" / "orq.js").read_text().startswith("/* orq.js") and (dest / "orq" / "admin.html").exists())
		check("publicar quita bots.json", not (dest / "bots.json").exists())
	print("TODO BIEN" if not fallos else f"FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
