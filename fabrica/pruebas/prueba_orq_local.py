"""orq.js en modo local (sin nube): las mismas reglas que la Nube, en un navegador de verdad.

	python -m pruebas.prueba_orq_local
"""

import functools
import http.server
import json
import shutil
import sys
import tempfile
import threading
from pathlib import Path

ORQ = Path(__file__).resolve().parents[1] / "apps" / "orq"

ESQUEMA = {"colecciones": {
	"recetas": {"leer": "todos", "escribir": "propios"},
	"notas": {"leer": "propios", "escribir": "propios"},
	"tablon": {"leer": "usuarios", "escribir": "compartido"},
	"avisos": {"leer": "usuarios", "escribir": "admin"},
	"contacto": {"leer": "admin", "escribir": "publico"},
}}

GUION = r"""
async () => {
	const r = [];
	const ok = (n, c, d) => r.push([n, !!c, d === undefined ? "" : String(d)]);
	const falla = async (n, f, patron) => { try { await f(); ok(n, false, "no fallo"); } catch (e) { ok(n, !patron || patron.test(e.message), e.message); } };
	const orq = await Orq.iniciar();
	ok("modo local", orq.local);
	ok("sin usuario al empezar", orq.usuario === null);
	let avisos = 0; orq.alCambiarUsuario(() => avisos++);
	await falla("correo no valido", () => orq.registrarse("nada", "123456"), /correo/);
	await falla("clave corta", () => orq.registrarse("a@b.es", "123"), /6 caracteres/);
	const d = await orq.registrarse("dueno@x.es", "secreto1", "Dueño");
	ok("el primero es el dueño", d.rol === "dueno", d.rol);
	ok("avisa al cambiar usuario", avisos === 1, avisos);
	await orq.coleccion("avisos").crear({ texto: "Bienvenidos" });
	await orq.salir();
	const contacto = orq.coleccion("contacto");
	await contacto.crear({ msg: "hola sin cuenta" });
	ok("sin cuenta no lee el contacto", (await contacto.lista()).length === 0);
	await falla("sin cuenta no crea recetas", () => orq.coleccion("recetas").crear({ t: "x" }), /Entra/);
	await falla("colección inventada", () => orq.coleccion("inventada").lista(), /no existe/);
	const ana = await orq.registrarse("ana@x.es", "secreto2", "Ana");
	ok("ana es usuaria", ana.rol === "usuario");
	await falla("correo repetido", () => orq.registrarse("ana@x.es", "otra123"), /Ya hay/);
	const recetas = orq.coleccion("recetas");
	let eventos = 0; const parar = recetas.escuchar(() => eventos++);
	const t = await recetas.crear({ titulo: "Tortilla", minutos: 30, id: "trampa", _autor: "trampa" });
	await recetas.crear({ titulo: "Gazpacho", minutos: 10 });
	ok("crear devuelve id propio y _mio", t.id !== "trampa" && t._mio && t._autor === ana.id);
	ok("escuchar avisa", eventos === 2, eventos);
	parar();
	ok("filtra por campo", (await recetas.lista({ donde: { titulo: "Gazpacho" } })).length === 1);
	ok("filtra contiene", (await recetas.lista({ donde: { titulo: { contiene: "tort" } } })).length === 1);
	ok("filtra mayor", (await recetas.lista({ donde: { minutos: { mayor: 15 } } })).length === 1);
	const orden = await recetas.lista({ orden: "minutos" });
	ok("ordena por campo", orden[0].titulo === "Gazpacho", orden.map(x => x.titulo));
	ok("limite", (await recetas.lista({ limite: 1 })).length === 1);
	const ed = await recetas.editar(t.id, { minutos: 25 });
	ok("editar mezcla", ed.titulo === "Tortilla" && ed.minutos === 25);
	await orq.coleccion("notas").crear({ n: "secreto de ana" });
	await orq.coleccion("tablon").crear({ m: "hola" });
	await falla("ana no publica avisos", () => orq.coleccion("avisos").crear({ texto: "x" }), /permiso/);
	ok("ana lee los avisos", (await orq.coleccion("avisos").lista()).length === 1);
	await falla("ana no ve miembros", () => orq.admin.miembros(), /administradores/);
	await orq.salir();
	const beto = await orq.registrarse("beto@x.es", "secreto3", "Beto");
	ok("beto ve las recetas de ana", (await recetas.lista()).length === 2);
	ok("beto no ve las notas de ana", (await orq.coleccion("notas").lista()).length === 0);
	await falla("beto no edita la receta de ana", () => recetas.editar(t.id, { titulo: "x" }), /permiso/);
	await falla("beto no borra la receta de ana", () => recetas.borrar(t.id), /permiso/);
	const tab = (await orq.coleccion("tablon").lista())[0];
	const tab2 = await orq.coleccion("tablon").editar(tab.id, { m: "hola!" });
	ok("tablón compartido: beto edita", tab2.m === "hola!");
	ok("soloMios", (await recetas.lista({ soloMios: true })).length === 0);
	ok("la IA local responde de ejemplo", /ejemplo/.test(await orq.ia.texto("¿qué cocino?")));
	const j = await orq.ia.json("dame una receta", { titulo: "", minutos: 0 });
	ok("la IA json devuelve la forma", "titulo" in j && "minutos" in j);
	await orq.salir();
	await orq.entrar("dueno@x.es", "secreto1");
	ok("el dueño ve las notas", (await orq.coleccion("notas").lista()).length === 1);
	ok("el dueño lee el contacto", (await contacto.lista()).length === 1);
	const ms = await orq.admin.miembros();
	ok("el dueño ve 3 miembros", ms.length === 3, ms.length);
	await orq.admin.cambiarRol(ms.find(m => m.correo === "beto@x.es").user_id, "admin");
	await falla("al dueño no se le cambia", () => orq.admin.cambiarRol(d.id, "usuario"), /dueño/);
	await orq.salir();
	await falla("clave mal", () => orq.entrar("beto@x.es", "mal"), /incorrectos/);
	await orq.entrar("beto@x.es", "secreto3");
	ok("beto ya es admin", orq.esAdmin());
	await recetas.borrar(t.id);
	ok("beto admin borra", (await recetas.lista()).length === 1);
	return r;
}
"""


def main() -> int:
	from playwright.sync_api import sync_playwright
	with tempfile.TemporaryDirectory() as t:
		raiz = Path(t)
		shutil.copytree(ORQ, raiz / "orq")
		(raiz / "orq" / "config.json").write_text(json.dumps({"app_id": "prueba", "nombre": "Prueba", "esquema": ESQUEMA}), encoding="utf-8")
		(raiz / "index.html").write_text('<!doctype html><meta charset="utf-8"><script src="orq/orq.js"></script><p>ok</p>', encoding="utf-8")
		class Callado(http.server.SimpleHTTPRequestHandler):
			def log_message(self, *a):
				pass
		h = functools.partial(Callado, directory=str(raiz))
		srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
		threading.Thread(target=srv.serve_forever, daemon=True).start()
		errores: list[str] = []
		try:
			with sync_playwright() as pw:
				nav = pw.chromium.launch()
				pg = nav.new_page()
				pg.on("pageerror", lambda e: errores.append(str(e)))
				pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
				res = pg.evaluate(GUION)
				nav.close()
		finally:
			srv.shutdown()
	fallos = 0
	for n, ok, d in res:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		fallos += not ok
	for e in errores:
		print("  ERROR JS", e)
	print("TODO BIEN" if not fallos and not errores else f"FALLOS: {fallos}")
	return 0 if not fallos and not errores else 1


if __name__ == "__main__":
	sys.exit(main())
