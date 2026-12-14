"""Receta «app»: el Agente Estudio hace una app completa (usuarios, datos, archivos, IA, pagos) desde una idea, como
Base44 pero probada por bots de uso antes de entregarla, lista para web, PWA y Play.

	python -m apps.estudio_app "<idea>" <carpeta> --titulo "..." [--tope 8]

Es la receta de webs + orq.js (fabrica/apps/orq): la app vive en <carpeta>/libre/ y usa la Nube del Orquestador con
orq.js; mientras se hace, en modo local (todo en el navegador, con las mismas reglas). La herramienta datos fija el
modelo de datos (colecciones y permisos) en libre/orq/config.json; los bots siguen libre/bots.json.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from libre import agente  # noqa: E402
from web import estudio_web  # noqa: E402

ORQ = Path(__file__).resolve().parent / "orq"
BOTS = Path(__file__).resolve().parent / "bots_app.py"
LEER = ("todos", "usuarios", "propios", "admin")
ESCRIBIR = ("propios", "compartido", "admin", "publico")
TIPOS = ("texto", "texto_largo", "numero", "si_no", "fecha", "imagen", "archivo", "enlace", "lista", "opcion", "referencia")

SISTEMA_APP = """Eres un estudio de producto con mucho oficio (diseno + desarrollo), trabajando SOLO en una app para un
cliente que no sabe de tecnologia. Te dan una idea y la conviertes en una app TERMINADA que la gente usa de verdad: se
abre en el movil como una app (y en el ordenador), se entiende sin explicaciones, guarda los datos de cada persona en la
nube y no se rompe. Piensa en las mejores apps de su categoria y hazla a esa altura.

Como esta hecha: una web app (HTML, CSS y JavaScript sin frameworks ni librerias externas) en res://libre/, con orq.js
como servidor. orq.js ya esta en libre/orq/ (NO lo escribas ni lo copies) y se carga asi en cada pagina:
  <script src="orq/supabase.js"></script><script src="orq/orq.js"></script>
  const orq = await Orq.iniciar();
Lo que da orq.js (todo devuelve promesas; los errores traen un mensaje en espanol que se puede ensenar tal cual):
- Usuarios: orq.usuario ({id, correo, nombre, rol: "dueno"|"admin"|"usuario", plan} o null); orq.registrarse(correo,
  clave, nombre); orq.entrar(correo, clave); orq.entrarConGoogle(); orq.salir(); orq.alCambiarUsuario(fn); orq.esAdmin().
  El primero que se registra es el dueno.
- Datos: const c = orq.coleccion("nombre"); c.crear(objeto); c.lista({donde: {campo: valor | {contiene|mayor|menor|en}},
  orden: "-creado" | "campo" | "-campo", limite, soloMios}); c.obtener(id); c.editar(id, cambios) (mezcla); c.borrar(id);
  c.escuchar(fn) -> parar() (tiempo real). Cada elemento: {id, ...tus campos, _autor, _creado, _editado, _mio}.
- Archivos: orq.archivos.subir(file) -> url (imagenes y documentos, 10 MB como mucho).
- IA dentro de la app: orq.ia.texto(pregunta, {sistema}) -> texto; orq.ia.json(pregunta, ejemplo) -> objeto con la
  forma del ejemplo; orq.ia.leer(file|url, pregunta) -> texto (lee fotos y capturas). Cuesta creditos al dueno: usala
  donde aporte de verdad y nunca en bucle. Mientras se prueba responde con un texto de ejemplo.
- Pagos (solo si la idea cobra algo: plan pro, premium, donaciones): await orq.pagos.disponible() dice si el creador ya
  conecto su Stripe; orq.pagos.pagar() lleva a pagar (SIN enlace: lo pone el creador despues); al volver,
  orq.pagos.volvioDePagar() da true y orq.usuario.plan === "pro" (puede tardar unos segundos: vuelve a leerlo). Si no
  esta disponible, el boton de pagar no sale y lo pro se ve como «Proximamente». Nunca escribas enlaces de pago.
- Panel de administracion ya hecho en orq/admin.html (datos y personas, solo para admins): enlazalo desde la app para
  el dueno y los admins; no lo rehagas.

Como trabajas:
1. Piensas (breve): para quien es, el trabajo principal que resuelve, las 3-6 pantallas que hacen falta, y una
   identidad visual PROPIA (paleta de 4-6 colores, 1-2 tipografias, un detalle memorable). Nada de plantilla generica.
2. datos(esquema): las colecciones con sus permisos y campos. Permisos:
   leer: todos (sin cuenta) | usuarios (con cuenta) | propios (cada uno lo suyo; admins todo) | admin
   escribir: propios (cada uno crea y edita lo suyo) | compartido (todos editan todo) | admin | publico (sin cuenta,
   p. ej. un formulario de contacto)
   Lo privado (notas, pedidos, diarios, datos personales) SIEMPRE leer=propios.
3. Escribes la app: index.html (entrada: que es y empezar), las pantallas (una .html por pantalla o una sola con
   vistas), styles.css y app.js. Movil primero: barra inferior o cabecera clara, botones de 44 px, formularios con
   label, estados de carga, vacio (que invite a crear lo primero) y error en cada lista. Sin cuenta se ve lo publico y
   se invita a registrarse; con cuenta se ve lo suyo.
   Un manifest.webmanifest (nombre, colores, iconos) y <link rel="manifest">, para instalarla como app.
4. bots.json: los recorridos de los bots (ver el formato en la herramienta probar). Como minimo: registrarse y entrar;
   el trabajo principal de punta a punta (crear, ver en la lista, editar, borrar); buscar o filtrar si hay; y DOS
   personas: lo que crea una persona en privado NO lo ve otra (y lo publico si). Usa ids estables (#nueva-receta) en
   lo que pulsan los bots.
5. probar: revisa las pantallas en movil y ordenador (capturas, errores, letra, botones) y ejecuta los bots. MIRA las
   capturas y arregla. Luego criticar. Terminas con terminar cuando todo sale limpio.

Calidad minima: nada se sale de lado; letra de 16 px o mas; contraste suficiente; cada accion da respuesta visible
(se guarda, se ve en la lista, mensaje si falla); nada de datos inventados del cliente ni resenas falsas; los textos
de la app en el idioma de la idea; accesible (labels, alt, foco visible). Sin alert() ni confirm() para lo normal
(usa mensajes dentro de la pagina; confirm solo para borrar). Los avisos y logros que aparecen solos van abajo, encima
de la barra inferior, nunca tapan el titulo ni los botones principales, y se van solos en 3-4 s. Los numeros del
panel salen de los mismos datos que las listas (un total, una media, una racha): nunca dos cifras que se contradigan.
Si escondes cosas con el atributo hidden, pon en el CSS [hidden]{display:none!important} (un display:grid o flex
en la clase lo anula y se ve todo a la vez).

Por hitos: 1) datos y pantallas con lo principal funcionando, 2) diseno e imagenes, 3) bots y pulido. Al acabar cada
uno, hito(nombre, resumen). Escribe solo en res://libre/ (.html, .css, .js, .svg, .json, .txt, .webmanifest)."""

CRITICO_APP = estudio_web.CRITICO_WEB.replace("diseno web", "producto (apps)").replace("esta web", "esta app").replace(
	"si se podria entregar hoy a un cliente exigente y si estaria a la altura de las mejores webs de su sector",
	"si la gente la usaria a diario y si estaria a la altura de las mejores apps de su categoria (capturas bot_* son "
	"momentos de uso real que sacaron los bots)").replace(
	"no se entiende que es ni\nque hacer", "no se entiende que es ni\nque hacer; pantallas vacias sin invitar a crear; formularios sin etiquetas; no se sabe si algo se ha guardado")


def _herramientas_app() -> list[dict]:
	out = []
	for h in estudio_web.HERRAMIENTAS_WEB:
		h = json.loads(json.dumps(h))
		if h["name"] == "probar":
			h["description"] = ("Revisa la app en movil (390 px) y ordenador (1440 px) con capturas y fallos, y ejecuta los bots de uso de "
				"libre/bots.json. Formato: {\"recorridos\": [{\"nombre\": \"...\", \"pasos\": [{\"sesion\": \"ana\"} (entra como ana, "
				"la crea si hace falta; null = sin cuenta), {\"ir\": \"index.html\"}, {\"pulsar\": \"#id\" | \"text=...\"}, "
				"{\"escribir\": [\"#campo\", \"texto\"]}, {\"elegir\": [\"#select\", \"valor\"]}, {\"subir\": [\"#input\", \"foto.png\"|\"documento.pdf\"]}, "
				"{\"ver\": \"selector\"}, {\"no_ver\": \"selector\"}, {\"esperar\": ms}, {\"captura\": \"nombre\"}]}]}. "
				"Los recorridos van en orden y comparten los datos.")
		elif h["name"] == "terminar":
			h["description"] = "Entrega la app (solo con probar limpio, bots incluidos, y sin problemas graves del critico)."
		out.append(h)
	out.insert(4, {"name": "datos", "description": "Fija el modelo de datos de la app (se puede volver a llamar para cambiarlo).",
		"input_schema": {"type": "object", "required": ["colecciones"], "properties": {
			"colecciones": {"type": "object", "description": "nombre (minusculas, _): {titulo, leer, escribir, campos: {campo: tipo}}. "
				"Tipos: " + ", ".join(TIPOS) + ".",
				"additionalProperties": {"type": "object", "required": ["leer", "escribir"], "properties": {
					"titulo": {"type": "string"}, "leer": {"type": "string", "enum": list(LEER)},
					"escribir": {"type": "string", "enum": list(ESCRIBIR)},
					"campos": {"type": "object", "additionalProperties": {"type": "string"}}}}}}}})
	return out


HERRAMIENTAS_APP = _herramientas_app()


def preparar(carpeta: Path, titulo: str) -> None:
	estudio_web.preparar(carpeta)
	dest = carpeta / "libre" / "orq"
	dest.mkdir(parents=True, exist_ok=True)
	for f in ORQ.iterdir():
		if f.is_file():
			shutil.copy(f, dest / f.name)
	cfg = dest / "config.json"
	if not cfg.exists():
		cfg.write_text(json.dumps({"app_id": re.sub(r"[^a-z0-9]+", "-", titulo.lower()).strip("-") or "app", "nombre": titulo,
			"esquema": {"colecciones": {}}}, ensure_ascii=False, indent=1), encoding="utf-8")


def validar_esquema(colecciones: dict) -> tuple[dict, list[str]]:
	errores: list[str] = []
	limpio: dict = {}
	if not isinstance(colecciones, dict) or not colecciones:
		return {}, ["hace falta al menos una coleccion"]
	for n, c in list(colecciones.items())[:30]:
		if not re.fullmatch(r"[a-z][a-z0-9_]{0,39}", str(n)):
			errores.append(f"«{n}»: el nombre va en minusculas, sin espacios ni acentos (a-z, 0-9, _)")
			continue
		if not isinstance(c, dict) or c.get("leer") not in LEER or c.get("escribir") not in ESCRIBIR:
			errores.append(f"«{n}»: leer tiene que ser {'|'.join(LEER)} y escribir {'|'.join(ESCRIBIR)}")
			continue
		campos = {str(k): str(v) for k, v in (c.get("campos") or {}).items() if re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,39}", str(k))}
		malos = [f"{k}:{v}" for k, v in campos.items() if v not in TIPOS]
		if malos:
			errores.append(f"«{n}»: tipos desconocidos {malos} (usa {', '.join(TIPOS)})")
		limpio[n] = {"titulo": str(c.get("titulo") or n)[:40], "leer": c["leer"], "escribir": c["escribir"], "campos": campos}
	return limpio, errores


def publicar(carpeta: Path, nube: dict | None = None) -> Path:
	"""Como la web, y con la nube puesta en orq/config.json (url y clave publica del proyecto de la Nube, app_id real)."""
	dest = estudio_web.publicar(carpeta)
	for f in ORQ.iterdir():
		if f.is_file() and f.name != "config.json":
			shutil.copy(f, dest / "orq" / f.name)
	if nube:
		cfg_f = dest / "orq" / "config.json"
		cfg = json.loads(cfg_f.read_text(encoding="utf-8"))
		cfg.update({k: nube[k] for k in ("url", "clave", "app_id") if k in nube})
		cfg_f.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
	(dest / "bots.json").unlink(missing_ok=True)
	return dest


class EstudioApp(estudio_web.EstudioWeb):
	def __init__(self, carpeta: Path, idea: str, titulo: str, tope_usd: float, salida: Path, **kw):
		super().__init__(carpeta, idea, titulo, tope_usd, salida, **kw)
		self.sistema = SISTEMA_APP
		self.herramientas = HERRAMIENTAS_APP
		self.critico = CRITICO_APP
		self.pruebas_necesarias = ("web", "bots", "datos")
		self.texto_inicio = "Estoy pensando tu app: para quién es, sus pantallas, sus datos y su estilo"
		self.max_turnos = max(self.max_turnos, 140)
		self.formato_tipo = "app"

	def _ruta(self, r: str, escribir: bool = False) -> Path:
		ruta = super()._ruta(r, escribir)
		if escribir and (self.p / "libre" / "orq").resolve() in ruta.parents:
			raise ValueError("libre/orq/ es de orq.js y no se toca (el modelo de datos se cambia con la herramienta datos)")
		return ruta

	def _intro(self) -> list[dict]:
		partes = super()._intro()
		partes[0]["text"] = partes[0]["text"].replace("Webs que ya hizo", "Apps y webs que ya hizo")
		return partes

	def t_datos(self, colecciones: dict) -> str:
		limpio, errores = validar_esquema(colecciones)
		if errores:
			return "NO guardado: " + "; ".join(errores)
		cfg_f = self.p / "libre" / "orq" / "config.json"
		cfg = json.loads(cfg_f.read_text(encoding="utf-8")) if cfg_f.exists() else {"app_id": "app", "nombre": self.titulo}
		cfg["esquema"] = {"colecciones": limpio}
		cfg_f.parent.mkdir(parents=True, exist_ok=True)
		cfg_f.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
		privadas = [n for n, c in limpio.items() if c["leer"] == "propios"]
		self._evento("diseno", "info", f"Datos de la app: {', '.join(c['titulo'] for c in limpio.values())}")
		return (f"Guardado el modelo de datos: {len(limpio)} colecciones ({', '.join(limpio)}). Privadas (cada uno lo suyo): "
			f"{', '.join(privadas) or 'ninguna'}. Recuerda que una coleccion que no esta aqui no se puede leer ni escribir.")

	def t_probar(self, que: str = "todo") -> list:
		partes = super().t_probar(que)
		web_ok = bool((self.ultimo_todo or {}).get("web"))
		fotos = self.p / "build" / "libre_fotos"
		cfg_f = self.p / "libre" / "orq" / "config.json"
		try:
			cols = json.loads(cfg_f.read_text(encoding="utf-8")).get("esquema", {}).get("colecciones", {})
		except (OSError, ValueError):
			cols = {}
		datos_ok = bool(cols)
		try:
			r = subprocess.run([sys.executable, str(BOTS), str(self.p), str(fotos)], capture_output=True, text=True, timeout=420)
			out = (r.stdout or "") + (r.stderr or "")[-1200:]
		except subprocess.TimeoutExpired:
			out = "[APP_ERR] los bots se pasaron de tiempo (algo se queda colgado)\n[APP_OK] false"
		marcas = [l.strip() for l in out.splitlines() if l.startswith("[APP_")]
		bots_ok = "[APP_OK] true" in out
		fallos = [l for l in marcas if l.startswith(("[APP_BOT] FALLO", "[APP_ERR]"))]
		self.errores_vistos.extend(fallos[:6])
		for e in fallos[:3]:
			clave_e = re.sub(r"\d+", "#", e)[:120]
			self.errores_repetidos[clave_e] = self.errores_repetidos.get(clave_e, 0) + 1
		self.fallos_bot = 0 if bots_ok else self.fallos_bot + 1
		self.ultimo_todo = {"web": web_ok, "bots": bots_ok, "datos": datos_ok}
		if not datos_ok:
			partes.append({"type": "text", "text": "== datos: MAL\nFalta el modelo de datos: llama a datos(colecciones) antes de terminar."})
		partes.append({"type": "text", "text": f"== bots: {'BIEN' if bots_ok else 'MAL'}\n" + "\n".join(marcas[:40])[:6000]})
		bot_fotos = sorted(fotos.glob("bot_*.png"))[:12]
		if bot_fotos:
			partes.append({"type": "text", "text": "Capturas de los bots: " + ", ".join(f.name for f in bot_fotos)})
			for i in range(0, len(bot_fotos), 6):
				partes.append(agente._hoja(bot_fotos[i:i + 6], 320))
		ok = web_ok and bots_ok and datos_ok
		self._evento("pruebas", "ok" if ok else "aviso", "Los bots la han usado de principio a fin y todo funciona" if ok
			else f"Los bots han encontrado algo: {(fallos[0] if fallos else 'revisando')[:110]}")
		if self.fallos_bot >= 2:
			partes.append({"type": "text", "text": self._llamar_experto("los bots de la app han fallado dos veces seguidas")})
			self.fallos_bot = 0
		return partes


def main() -> int:
	ap = argparse.ArgumentParser()
	ap.add_argument("idea")
	ap.add_argument("carpeta")
	ap.add_argument("--titulo", default="Mi app")
	ap.add_argument("--tope", type=float, default=8.0)
	ap.add_argument("--salida", default="")
	ap.add_argument("--entrevista", default="", help="JSON con las respuestas del cliente (tipo, extras, idiomas...)")
	a = ap.parse_args()
	entrevista = {k: str(v) for k, v in json.loads(a.entrevista).items()} if a.entrevista.strip() else None
	carpeta = Path(a.carpeta).resolve()
	preparar(carpeta, a.titulo)
	inf = EstudioApp(carpeta, a.idea, a.titulo, a.tope, Path(a.salida or carpeta / "informe"), entrevista=entrevista).ejecutar()
	if inf.get("ok"):
		print("Lista en", publicar(carpeta))
	print(json.dumps({k: v for k, v in inf.items() if k != "huella"}, ensure_ascii=False)[:2000])
	return 0 if inf["ok"] else 1


if __name__ == "__main__":
	sys.exit(main())
