"""Trabajador de la fabrica: toma juegos de la cola de Supabase, los fabrica y sube el resultado.

	export SUPABASE_URL=https://xxxx.supabase.co
	export SUPABASE_SERVICE_ROLE_KEY=...        (secreto: solo en la maquina del trabajador)
	export ANTHROPIC_API_KEY=...                (directora real; o --simulado)
	python -m trabajador --comfy http://127.0.0.1:8188 --apk --web

Ciclo:
	1 - claim_game_job: toma el trabajo mas antiguo de la cola (varios trabajadores no se pisan).
	2 - Fabrica el juego con la cadena; cada paso se manda a job_progress (Chispa lo cuenta).
	3 - Sube APK, paquete web (index.pck), ficha de Google Play, clip para redes, capturas, icono, informe y el proyecto de Godot al almacen 'juegos'.
	4 - complete_game_job: crea el proyecto y guarda el coste real. Si algo falla, fail_job
	    devuelve las tuercas (con el tope diario) y guarda lo que costo de verdad.
	5 - Cada 5 minutos llama a expire_stuck_jobs (trabajos colgados o en cola demasiado tiempo).
"""

import argparse
import json
import mimetypes
import re
import os
import shutil
import socket
import sys
import tempfile
import time
import traceback
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

import cadena
import cambio
import versiones
from director import llm


class Supabase:
	def __init__(self, url: str, clave: str):
		self.url = url.rstrip("/")
		self.clave = clave

	def _peticion(self, metodo: str, ruta: str, datos: bytes | None, tipo: str, extra: dict | None = None) -> bytes:
		cab = {"apikey": self.clave, "Authorization": f"Bearer {self.clave}", "Content-Type": tipo}
		cab.update(extra or {})
		req = urllib.request.Request(self.url + ruta, data=datos, method=metodo, headers=cab)
		for intento in range(4):
			try:
				with urllib.request.urlopen(req, timeout=120) as r:
					return r.read()
			except urllib.error.HTTPError as e:
				cuerpo = e.read().decode("utf-8", "replace")[:400]
				if e.code >= 500 and intento < 3:
					time.sleep(2 * (intento + 1))
					continue
				raise RuntimeError(f"Supabase {metodo} {ruta}: HTTP {e.code} {cuerpo}") from e
			except urllib.error.URLError as e:
				if intento < 3:
					time.sleep(2 * (intento + 1))
					continue
				raise RuntimeError(f"Supabase sin conexion: {e}") from e
		raise RuntimeError("Supabase: reintentos agotados")

	def rpc(self, funcion: str, **params: object) -> object:
		r = self._peticion("POST", f"/rest/v1/rpc/{funcion}", json.dumps(params).encode("utf-8"), "application/json")
		return json.loads(r.decode("utf-8")) if r else None

	def bajar(self, ruta: str, destino: Path, bucket: str = "juegos") -> Path:
		datos = self._peticion("GET", f"/storage/v1/object/{bucket}/" + urllib.parse.quote(ruta), None, "application/octet-stream")
		destino.write_bytes(datos)
		return destino

	def subir(self, ruta: str, archivo: Path, bucket: str = "juegos", cache_s: int = 0) -> str:
		tipo = mimetypes.guess_type(archivo.name)[0] or "application/octet-stream"
		if archivo.suffix == ".apk":
			tipo = "application/vnd.android.package-archive"
		elif archivo.suffix == ".wasm":
			tipo = "application/wasm"
		elif archivo.suffix in (".js", ".mjs"):
			tipo = "text/javascript"
		destino = f"/storage/v1/object/{bucket}/" + urllib.parse.quote(ruta)
		cabeceras = {"x-upsert": "true"}
		if cache_s:
			cabeceras["cache-control"] = f"max-age={cache_s}"
		self._peticion("POST", destino, archivo.read_bytes(), tipo, cabeceras)
		return ruta

	def listar(self, prefijo: str, bucket: str = "juegos", limite: int = 200) -> list[dict]:
		"""Archivos de una carpeta del almacen (nombre y fecha)."""
		r = self._peticion("POST", f"/storage/v1/object/list/{bucket}",
			json.dumps({"prefix": prefijo, "limit": limite, "sortBy": {"column": "created_at", "order": "asc"}}).encode("utf-8"), "application/json")
		return json.loads(r.decode("utf-8")) if r else []

	def borrar(self, rutas: list[str], bucket: str = "juegos") -> None:
		"""Borra archivos del almacen. Nunca para la fabrica: si falla, solo se avisa."""
		rutas = [r for r in rutas if r]
		if not rutas:
			return
		try:
			self._peticion("DELETE", f"/storage/v1/object/{bucket}", json.dumps({"prefixes": rutas}).encode("utf-8"), "application/json")
		except Exception as e:  # noqa: BLE001
			print(f"[trabajador] no se pudieron borrar {len(rutas)} archivos viejos: {e}", flush=True)


## Al guardar una version nueva, de la anterior sobra lo pesado: el proyecto nuevo ya lleva todo el
## historial (volver atras sale de ahi) y la app solo ensena los archivos de la version actual.
PESADOS = ("apk", "web", "clip", "ficha", "proyecto")


def borrar_seguro(sb: "Supabase", rutas: list[str], bucket: str = "juegos") -> None:
	"""Limpieza despues de cerrar un trabajo: jamas puede convertir un juego terminado en un fallo."""
	try:
		sb.borrar(rutas, bucket=bucket)
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] limpieza omitida: {e}", flush=True)


def limpiar_version_anterior(sb: "Supabase", previos: dict, nuevos: dict) -> None:
	borrar_seguro(sb, [previos.get(k) for k in PESADOS if previos.get(k) and previos.get(k) != nuevos.get(k)])


## Cache del arte (cadena.clave_arte): si un juego falla despues de dibujar, el reintento con el mismo
## diseno recupera el arte en vez de volver a pagar la GPU. Se borra al terminar bien y a los 3 dias.
CARPETA_CACHE = "cache_arte"
DIAS_CACHE = 3


class CacheArte:
	def __init__(self, sb: "Supabase"):
		self.sb = sb

	@staticmethod
	def ruta(clave: str) -> str:
		return f"{CARPETA_CACHE}/{clave}.zip"

	def bajar(self, clave: str, destino: Path) -> bool:
		try:
			self.sb.bajar(self.ruta(clave), destino)
			return destino.exists() and destino.stat().st_size > 0
		except Exception:  # noqa: BLE001 - no esta (lo normal): se dibuja
			return False

	def subir(self, clave: str, archivo: Path) -> None:
		if archivo.stat().st_size > LIMITE_SUBIDA:
			print(f"[trabajador] cache de arte demasiado grande ({archivo.stat().st_size // 1048576} MB): no se guarda", flush=True)
			return
		self.sb.subir(self.ruta(clave), archivo)


def limpiar_cache_arte(sb: "Supabase", dias: int = DIAS_CACHE) -> int:
	"""Borra la cache de arte de mas de N dias (de juegos que fallaron y nadie reintento)."""
	import datetime as _dt
	limite = _dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(days=dias)
	viejos = []
	for f in sb.listar(CARPETA_CACHE + "/") or []:
		try:
			fecha = _dt.datetime.fromisoformat(str(f.get("created_at", "")).replace("Z", "+00:00"))
		except ValueError:
			continue
		if f.get("name") and fecha < limite:
			viejos.append(f"{CARPETA_CACHE}/{f['name']}")
	borrar_seguro(sb, viejos)
	return len(viejos)


def guardar_diseno_fallido(sb: "Supabase", job: str, tmp: Path) -> None:
	"""Si el juego falla, su diseno queda en el trabajo: «Reintentar» lo fabrica igual (y recupera el arte)."""
	try:
		disenos = sorted(tmp.glob("*/fabrica/diseno.json"))
		if disenos:
			sb.rpc("guardar_diseno", p_job=job, p_spec=json.loads(disenos[0].read_text(encoding="utf-8")))
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] no se pudo guardar el diseno para reintentar: {e}", flush=True)


## CPU de la fabrica en RunPod (4 vCPU serverless): se suma al coste real de cada trabajo.
CPU_USD_SEG = float(os.environ.get("ORQ_CPU_USD_SEG") or "0.000061")


def coste_real(gasto: "llm.Gasto", t0: float) -> float:
	"""IA + GPU (todas las maquinas) + CPU de la fabrica. Lo que de verdad ha costado el trabajo."""
	from arte import runpod as _runpod
	return round(gasto.usd + _runpod.GASTO["usd"] + (time.time() - t0) * CPU_USD_SEG, 4)


def oyente_progreso(sb: "Supabase", job: str, campos: tuple):
	"""Manda el avance a la app. Si el servidor ya dio el trabajo por perdido (caducado), se avisa a la
	fabrica para que no siga gastando GPU en algo que nadie va a recibir."""
	from arte import runpod as _runpod

	def avisar(ev: dict) -> None:
		ligero = {k: v for k, v in ev.items() if k in campos}
		sigue = sb.rpc("job_progress", p_job=job, p_event=ligero)
		if sigue is False:
			_runpod.GASTO["cancelado"] = True
			print(f"[trabajador] {job}: el servidor lo dio por terminado; se deja de gastar", flush=True)
	return avisar


## Creación en vivo (5 dic): lo que la receta va haciendo llega a la app al momento (miniaturas y textos para leer) y,
## en el paso clave, el usuario puede pedir un cambio. Si no contesta en ESPERA_RESPUESTA_S, la fábrica sigue sola.
CAMPOS_VIVO = ("paso", "estado", "mensaje", "t", "titulo", "foto", "leer", "leer_titulo", "espera")
## 13 dic: 75 s (antes 120). Hay botón «Sigue» para no esperar; dos minutos parados en cada canción y pódcast pesaban.
ESPERA_RESPUESTA_S = int(os.environ.get("ORQ_ESPERA_RESPUESTA_S") or "75")
SEGUIR = "__seguir__"



def _barato(detalle: dict) -> bool | None:
	"""Modo de estudio por encargo («barato»: plan del grande y construye el pequeño); si no lo dice, la variable."""
	m = str(detalle.get("estudio") or "")
	return True if m == "barato" else (False if m == "normal" else None)

class EnVivo:
	def __init__(self, sb: "Supabase", usuario: str, job: str, carpeta: Path) -> None:
		self.sb, self.job = sb, job
		self.destino = f"{usuario}/{job}/vivo"
		self.carpeta = carpeta / "_vivo"
		self.carpeta.mkdir(parents=True, exist_ok=True)
		self.n = 0
		## Lo que dicen los críticos al revisar sale en la app, en el paso en el que se está (7 dic).
		self.paso = "diseno"
		llm.VIVO["oir"] = lambda m: cadena.evento(self.paso, "info", m[:220])

	def _subir(self, archivo: Path) -> str | None:
		try:
			return self.sb.subir(f"{self.destino}/{archivo.name}", archivo)
		except Exception as e:  # noqa: BLE001 - una vista previa que no sube no para la creación
			print(f"[trabajador] vista previa sin subir: {e}", flush=True)
			return None

	def _miniatura(self, ruta) -> str | None:
		from PIL import Image
		try:
			img = Image.open(ruta).convert("RGBA")
			fondo = Image.new("RGB", img.size, (24, 22, 30))
			fondo.paste(img, (0, 0), img)
			fondo.thumbnail((640, 640))
			self.n += 1
			dest = self.carpeta / f"{self.n:03d}.jpg"
			fondo.save(dest, quality=80)
			return self._subir(dest)
		except Exception as e:  # noqa: BLE001
			print(f"[trabajador] miniatura fallida: {e}", flush=True)
			return None

	def _texto(self, texto: str) -> str | None:
		self.n += 1
		dest = self.carpeta / f"{self.n:03d}.txt"
		dest.write_text(texto[:60000], encoding="utf-8")
		return self._subir(dest)

	def avisar(self, paso: str, estado: str, mensaje: str, foto=None, texto: str | None = None, titulo_texto: str | None = None, **_: object) -> None:
		if paso not in ("espera", "fin"):
			self.paso = paso
		extra: dict = {}
		if foto is not None:
			u = self._miniatura(foto)
			if u:
				extra["foto"] = u
		if texto:
			u = self._texto(texto)
			if u:
				extra["leer"] = u
				extra["leer_titulo"] = titulo_texto or "Leer"
		cadena.evento(paso, estado, mensaje, **extra)

	def preguntar(self, resumen: str) -> str | None:
		"""Enseña el borrador y espera un rato: devuelve los cambios pedidos o None (seguir tal cual)."""
		u = self._texto(resumen)
		if not u:
			return None
		cadena.evento("espera", "inicio", "Míralo: si quieres cambiar algo, dímelo ahora. Si no, sigo sola en un minuto",
			leer=u, leer_titulo="Leer el borrador", espera=ESPERA_RESPUESTA_S)
		fin = time.time() + ESPERA_RESPUESTA_S
		while time.time() < fin:
			time.sleep(4)
			try:
				r = self.sb.rpc("leer_respuesta", p_job=self.job)
			except Exception as e:  # noqa: BLE001
				print(f"[trabajador] leer_respuesta: {e}", flush=True)
				r = None
			if isinstance(r, str) and r.strip():
				if r.strip() == SEGUIR:
					cadena.evento("espera", "ok", "Sigo adelante")
					return None
				cadena.evento("espera", "ok", f"Apunto tu cambio: «{r.strip()[:120]}»")
				return r.strip()
		cadena.evento("espera", "ok", "Sigo adelante con lo que había")
		return None


## Supabase gratis no admite archivos de mas de 50 MB.
## 15 dic: con Supabase Pro el límite por archivo sube (se cambia en el bucket y aquí con ORQ_LIMITE_SUBIDA_MB).
LIMITE_SUBIDA = int(float(os.environ.get("ORQ_LIMITE_SUBIDA_MB") or 49) * 1024 * 1024)


def comprimir_proyecto(proyecto: Path, destino: Path) -> Path:
	_comprimir(proyecto, destino, con_versiones=True)
	if destino.stat().st_size > LIMITE_SUBIDA:
		## Si aun asi no cabe, se guardan solo el juego actual y su memoria (sin las versiones viejas).
		print(f"[trabajador] proyecto de {destino.stat().st_size // 1048576} MB: se guarda sin versiones antiguas", flush=True)
		_comprimir(proyecto, destino, con_versiones=False)
	return destino


def _comprimir(proyecto: Path, destino: Path, con_versiones: bool) -> Path:
	"""Proyecto de Godot listo para abrir (sin cache, compilaciones ni el arte en bruto). Incluye
	la memoria y las versiones (fabrica/memoria.json y fabrica/versiones): asi se puede seguir
	cambiando y volver atras."""
	## Las instantaneas de versiones repiten casi todo el juego: un archivo identico al del juego
	## actual no se guarda dos veces (Supabase gratis no admite archivos de mas de 50 MB).
	iguales: list[str] = []
	with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
		for f in proyecto.rglob("*"):
			rel = f.relative_to(proyecto)
			if f.is_dir() or rel.parts[0] in (".godot", "build", "android") or (rel.parts[0] == "fabrica" and len(rel.parts) > 1 and rel.parts[1] == "arte"):
				continue
			## La ficha, las capturas y el clip ya se suben aparte: dentro del zip estaban repetidos (~10 MB por juego).
			if rel.parts[:2] in (("fabrica", "ficha"), ("fabrica", "capturas"), ("fabrica", "clip")):
				continue
			if rel.parts[:2] == ("fabrica", "versiones") and not con_versiones:
				continue
			if rel.parts[:2] == ("fabrica", "versiones") and len(rel.parts) > 3:
				vivo = proyecto.joinpath(*rel.parts[3:])
				if vivo.is_file() and vivo.stat().st_size == f.stat().st_size and vivo.read_bytes() == f.read_bytes():
					iguales.append(rel.as_posix())
					continue
			z.write(f, rel.as_posix())
		z.writestr(IGUALES, json.dumps(iguales))
	return destino


IGUALES = "fabrica/versiones_iguales.json"


def descomprimir_proyecto(zipf: Path, proyecto: Path) -> None:
	"""Al reves que comprimir_proyecto: vuelve a poner en las versiones los archivos que eran iguales."""
	with zipfile.ZipFile(zipf) as z:
		z.extractall(proyecto)
	lista = proyecto / IGUALES
	if lista.exists():
		for rel in json.loads(lista.read_text(encoding="utf-8")):
			partes = Path(rel).parts
			origen = proyecto.joinpath(*partes[3:])
			if origen.is_file():
				(proyecto / rel).parent.mkdir(parents=True, exist_ok=True)
				shutil.copy2(origen, proyecto / rel)


def _subir_version(sb: Supabase, carpeta: str, inf: dict, proyecto: Path, tmp: Path) -> dict:
	"""Sube APK, capturas, icono, informe y proyecto de una version. Devuelve sus rutas."""
	archivos: dict = {"capturas": [], "version": inf.get("version", 1)}
	cadena.evento("subida", "inicio", "Guardando tu juego en la nube...")
	def opcional(clave: str, destino: str, origen: Path) -> None:
		try:
			archivos[clave] = sb.subir(destino, origen)
		except Exception as e:  # noqa: BLE001 - sin este archivo el juego funciona igual
			mb = origen.stat().st_size / 1048576 if origen.exists() else 0
			archivos.setdefault("avisos", []).append(f"{clave}: no se pudo guardar ({mb:.0f} MB): {str(e)[:120]}")
			print(f"[trabajador] {clave} no subido ({mb:.0f} MB): {e}", flush=True)

	if inf.get("apk"):
		opcional("apk", f"{carpeta}/{Path(inf['apk']).name}", Path(inf["apk"]))
	if inf.get("web"):
		## 1 - Solo el paquete del juego: el motor web es comun y esta en el bucket "motor".
		archivos["web"] = sb.subir(f"{carpeta}/web/index.pck", Path(inf["web"]))
	if inf.get("clip"):
		opcional("clip", f"{carpeta}/clip_vertical.mp4", Path(inf["clip"]))
	if inf.get("ficha"):
		opcional("ficha", f"{carpeta}/ficha_google_play.zip", Path(inf["ficha"]))
	for c in inf.get("capturas", []):
		archivos["capturas"].append(sb.subir(f"{carpeta}/capturas/{Path(c).name}", Path(c)))
	archivos["icono"] = sb.subir(f"{carpeta}/icono.png", proyecto / "icon.png")
	## Niveles de esta version para el editor manual de la app (mapas, nombres y genero).
	game = json.loads((proyecto / "game.json").read_text(encoding="utf-8"))
	dis = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
	niveles = proyecto / "fabrica" / "niveles.json"
	niveles.write_text(json.dumps({"genero": dis.get("genero", "plataformas"), "nombres": [lv.get("name", "") for lv in game["levels"]],
		"mapas": [lv["map"] for lv in game["levels"]], "enemigos": [e["tipo"] for e in dis.get("enemigos", [])],
		"jefe": bool(dis.get("jefe"))}, ensure_ascii=False), encoding="utf-8")
	archivos["niveles"] = sb.subir(f"{carpeta}/niveles.json", niveles)
	informe = proyecto / "fabrica" / "informe.json"
	informe.write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
	archivos["informe"] = sb.subir(f"{carpeta}/informe.json", informe)
	nombre = proyecto.name + "_godot.zip"
	archivos["proyecto"] = sb.subir(f"{carpeta}/{nombre}", comprimir_proyecto(proyecto, tmp / nombre))
	cadena.evento("subida", "ok", "Juego guardado")
	return archivos


def atender_cambio(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Cambio por instruccion o vuelta a una version: baja la ultima version, la cambia y sube la nueva."""
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	print(f"[trabajador] {trabajo['kind']} {job}: {detalle.get('instruccion', detalle.get('version', ''))}", flush=True)
	t0 = time.time()
	avisar = oyente_progreso(sb, job, ("paso", "estado", "mensaje", "t", "titulo", "imagenes", "version", "adelanto"))

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_cambio_"))
	usd = 0.0
	try:
		archivos_previos = trabajo.get("project_files") or {}
		if not archivos_previos.get("proyecto"):
			raise RuntimeError("El juego no tiene proyecto guardado")
		cadena.evento("preparar", "inicio", "Abriendo tu juego...")
		zipf = sb.bajar(archivos_previos["proyecto"], tmp / "previo.zip")
		proyecto = tmp / Path(archivos_previos["proyecto"]).name.replace("_godot.zip", "")
		descomprimir_proyecto(zipf, proyecto)
		mem = versiones.memoria(proyecto)
		if int(mem["version"]) != int(trabajo.get("project_version") or 0):
			raise RuntimeError(f"Versiones desalineadas: proyecto v{mem['version']}, servidor v{trabajo.get('project_version')}")
		ruta_adelanto = f"{usuario}/{trabajo['project_id']}/adelanto/index.pck"
		comunes = dict(proyecto=str(proyecto), simulado=opciones.simulado, arte_simulado=opciones.arte_simulado,
			comfy=opciones.comfy, crear=opciones.crear, editar=opciones.editar, lado=opciones.lado,
			semilla=int(job.replace("-", "")[:6], 16) % 100000, slug="", apk=opciones.apk, capturas=opciones.capturas, web=opciones.web, ficha=opciones.ficha,
			## Un cambio no vuelve a grabar el clip de redes (40 s de espera en cada cambio): la version
			## nueva hereda el que ya tenia. Los videos nuevos se piden aparte (estudio de marketing).
			clip=False,
			## Jugar el cambio cuanto antes: en cuanto los bots lo dan por bueno se sube la version para
			## jugar y la app la ofrece; el APK, las capturas y la ficha siguen mientras tanto.
			adelanto=lambda pck: sb.subir(ruta_adelanto, pck))
		if trabajo["kind"] == "game_restore":
			inf = cambio.volver(argparse.Namespace(volver=int(detalle["version"]), **comunes))
		elif detalle.get("actualizar"):
			## Arreglar sin rehacer: mismo juego con el kit de hoy; solo se dibuja lo nuevo.
			## Animar los personajes con video (solo encargos del escaparate, con el tope que se pida, max 3 $).
			tope_antes = os.environ.get("ORQ_TOPE_GPU_DURO")
			animar = bool(detalle.get("animar")) and bool(detalle.get("semilla"))
			if animar:
				os.environ["ORQ_TOPE_GPU_DURO"] = str(min(float(detalle.get("tope_usd") or 2.0), 3.0))
			## Piezas de arte que salieron mal y se piden otra vez (solo encargos del escaparate).
			if detalle.get("semilla") and isinstance(detalle.get("rehacer"), dict):
				os.environ["ORQ_REHACER"] = json.dumps(detalle["rehacer"], ensure_ascii=False)[:2000]
			if detalle.get("semilla") and detalle.get("redibujar"):
				os.environ["ORQ_REDIBUJAR"] = ",".join(str(x) for x in detalle["redibujar"])[:200]
			try:
				inf = cambio.actualizar(argparse.Namespace(animar=animar, **comunes))
			finally:
				os.environ.pop("ORQ_REDIBUJAR", None)
				os.environ.pop("ORQ_REHACER", None)
				if tope_antes is None:
					os.environ.pop("ORQ_TOPE_GPU_DURO", None)
				else:
					os.environ["ORQ_TOPE_GPU_DURO"] = tope_antes
			usd = float(inf.get("coste_usd", {}).get("total", 0.0))
		elif detalle.get("experto"):
			## Modo experto: el proyecto cambiado a mano en Godot (bucket privado «experto»).
			ruta = str(detalle["experto"])
			if not ruta.startswith(f"{usuario}/{trabajo['project_id']}/"):
				raise RuntimeError("El proyecto subido no es de este juego")
			zip_autor = sb.bajar(ruta, tmp / "experto.zip", bucket="experto")
			inf = cambio.importar_experto(argparse.Namespace(zip=str(zip_autor), **comunes))
		elif trabajo["kind"] == "game_mod":
			inf = cambio.programar(argparse.Namespace(instruccion=detalle.get("instruccion", ""), **comunes))
			usd = float(inf.get("coste_usd", {}).get("total", 0.0))
		else:
			if any(o.get("referencia") for o in (detalle.get("plan") or {}).get("operaciones", [])):
				_bajar_referencia(sb, usuario, trabajo["project_id"], proyecto, tmp)
			inf = cambio.cambiar(argparse.Namespace(instruccion=detalle.get("instruccion", ""), plan=json.dumps(detalle["plan"]),
				solo_plan=False, volver=0, **comunes))
			usd = float(inf.get("coste_usd", {}).get("total", 0.0))
		carpeta = f"{usuario}/{trabajo['project_id']}/v{inf['version']}"
		archivos = _subir_version(sb, carpeta, inf, proyecto, tmp)
		if not archivos.get("clip") and archivos_previos.get("clip"):
			archivos["clip"] = archivos_previos["clip"]
		diseno = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
		sb.rpc("complete_change_job", p_job=job, p_cost_usd=max(usd, coste_real(llm.Gasto(), t0)), p_units=0, p_title=diseno["titulo"],
			p_spec=diseno, p_files=archivos, p_version=inf["version"])
		limpiar_version_anterior(sb, archivos_previos, archivos)
		print(f"[trabajador] listo {job}: v{inf['version']}", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se devuelve al usuario
		traceback.print_exc()
		try:
			devuelto = sb.rpc("fail_job", p_job=job, p_error=str(e)[:400] or e.__class__.__name__,
				p_cost_usd=max(usd, coste_real(llm.Gasto(), t0)), p_refund=True)
			print(f"[trabajador] fallo {job}; devuelto={devuelto}", flush=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)
		## El adelanto solo vale mientras dura el trabajo (la version buena ya esta en su carpeta).
		borrar_seguro(sb, [f"{usuario}/{trabajo['project_id']}/adelanto/index.pck"])
		if detalle.get("experto"):
			borrar_seguro(sb, [str(detalle["experto"])], bucket="experto")


def _bajar_referencia(sb: Supabase, usuario: str, proyecto_id: str, proyecto: Path, tmp: Path) -> None:
	"""El dibujo del autor (ya revisado por heroe-dibujo) a fabrica/referencias/heroe.png, como PNG
	de 1024 px como mucho (llega como PNG, JPG o WEBP)."""
	from PIL import Image

	crudo = sb.bajar(f"{usuario}/{proyecto_id}/heroe.png", tmp / "referencia_subida", bucket="referencias")
	img = Image.open(crudo)
	img.thumbnail((1024, 1024))
	destino = proyecto / "fabrica" / "referencias" / "heroe.png"
	destino.parent.mkdir(parents=True, exist_ok=True)
	img.convert("RGBA").save(destino, "PNG")


FORMATOS_PROMO = ("video", "cancion", "libro", "comic", "web", "app", "obra", "arte")


def atender_promo(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Piloto de marketing de una creación (vídeo, canción, cuento, web o app): plan de 14 días y recursos para redes
	hechos con lo que la creación ya tiene. Se guarda como el marketing de los juegos (projects.files.marketing)."""
	from marketing import promo_creacion as pc
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	f = trabajo.get("project_files") or {}
	fmt = str(f.get("formato"))
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, ("paso", "estado", "mensaje", "t", "titulo"))
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_promo_"))
	try:
		cadena.evento("preparar", "inicio", "Reuniendo lo que ya tiene tu creación...")

		def bajar(ruta: str | None, nombre: str) -> Path | None:
			if not ruta:
				return None
			try:
				return sb.bajar(ruta, tmp / nombre)
			except Exception as e:  # noqa: BLE001 - un archivo que falta no para el resto
				print(f"[trabajador] promo: no se pudo bajar {ruta}: {e}", flush=True)
				return None
		a: dict = {}
		if fmt == "video":
			a["principal"] = bajar(f.get("miniatura"), "miniatura.jpg")
			a["video"] = bajar(f.get("video"), "video.mp4")
		elif fmt == "cancion":
			a["principal"] = bajar(f.get("portada"), "portada.jpg")
			a["audio"] = bajar(f.get("audio"), "audio.mp3")
			clip = f.get("videoclip") if isinstance(f.get("videoclip"), dict) else {}
			if clip.get("video"):
				a["video"] = bajar(clip["video"], "videoclip.mp4")
		elif fmt == "obra":
			a["principal"] = bajar(f.get("portada"), "portada.jpg")
			a["imagenes"] = [a["principal"]] if a.get("principal") else []
		elif fmt == "arte":
			vs = [p for p in (bajar(r, f"var_{k}.png") for k, r in enumerate((f.get("variantes") or [])[:4])) if p]
			a["principal"] = vs[0] if vs else bajar(f.get("portada"), "portada.png")
			a["imagenes"] = vs
		elif fmt == "comic":
			pags = [p for p in (bajar(r, f"pag_{k:02d}.jpg") for k, r in enumerate((f.get("paginas_img") or [])[:6])) if p]
			a["principal"] = bajar(f.get("portada"), "portada.jpg") or (pags[0] if pags else None)
			a["imagenes"] = pags or ([a["principal"]] if a.get("principal") else [])
		elif fmt == "libro":
			ilus = [p for p in (bajar(r, f"ilus_{k:02d}.jpg") for k, r in enumerate((f.get("ilustraciones") or [])[:7])) if p]
			a["principal"] = ilus[0] if ilus else bajar(f.get("portada"), "portada.jpg")
			a["imagenes"] = ilus[1:] or ilus
			a["video"] = bajar(f.get("video"), "video_cuento.mp4")
		else:
			caps = [p for p in (bajar(r, f"cap_{k}.png") for k, r in enumerate((f.get("capturas") or [])[:6])) if p]
			a["principal"] = caps[0] if caps else bajar(f.get("icono"), "icono.png")
			a["imagenes"] = caps
		if not a.get("principal"):
			raise RuntimeError("La creación no tiene imágenes con las que preparar la promoción")
		a = {k: v for k, v in a.items() if v}
		titulo = str(f.get("titulo") or "")
		if not titulo:
			try:
				filas = json.loads(sb._peticion("GET", f"/rest/v1/projects?id=eq.{trabajo['project_id']}&select=title", None, "application/json") or b"[]")
				titulo = str((filas[0] if filas else {}).get("title") or "")
			except Exception:  # noqa: BLE001
				titulo = ""
		c = {"formato": fmt, "titulo": titulo or "Mi creación", "resumen": f.get("resumen", ""), "idioma": "es",
			"url": (f.get("publicada") or {}).get("url") if isinstance(f.get("publicada"), dict) else None,
			"detalles": {k: f.get(k) for k in ("duracion", "orientacion", "paginas") if f.get(k)}}
		cadena.evento("preparar", "ok", "Listo para preparar la promoción")
		r = pc.crear(c, a, tmp / "promo", gasto, avisar=lambda paso, estado, mensaje: cadena.evento(paso, estado, mensaje))
		version = int(trabajo.get("project_version") or 1)
		carpeta = f"{usuario}/{trabajo['project_id']}/v{version}/marketing"
		cadena.evento("subida", "inicio", "Guardando la promoción...")
		archivos = {"tipo": "promo", "plan": r["plan"], "version": version,
			"clips": [sb.subir(f"{carpeta}/{p.name}", p) for p in r["clips"]],
			"carrusel": [sb.subir(f"{carpeta}/{p.name}", p) for p in r["carrusel"]],
			"cuadrada": sb.subir(f"{carpeta}/cuadrada.png", r["cuadrada"]), "historia": sb.subir(f"{carpeta}/historia.png", r["historia"]),
			"calendario": sb.subir(f"{carpeta}/calendario.md", r["calendario_md"]), "zip": sb.subir(f"{carpeta}/promo.zip", r["zip"])}
		cadena.evento("subida", "ok", "Guardada")
		sb.rpc("complete_marketing_job", p_job=job, p_cost_usd=round(gasto.usd, 4), p_files=archivos)
		print(f"[trabajador] promo lista {job} ({fmt}, {gasto.usd:.3f} $)", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(gasto.usd, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_marketing(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Videos para redes: baja la version actual, el estudio de marketing hace 3 clips y se suben."""
	if str((trabajo.get("project_files") or {}).get("formato")) in FORMATOS_PROMO:
		return atender_promo(sb, trabajo, opciones)
	from marketing import estudio
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	print(f"[trabajador] marketing {job} (proyecto {trabajo['project_id']})", flush=True)
	gasto = llm.Gasto()

	def avisar(ev: dict) -> None:
		ligero = {k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t", "titulo")}
		sb.rpc("job_progress", p_job=job, p_event=ligero)

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_mkt_"))
	try:
		proyecto = _abrir_proyecto(sb, trabajo, tmp)
		r = estudio.generar(proyecto, opciones.simulado, gasto)
		version = int(trabajo.get("project_version") or 1)
		carpeta = f"{usuario}/{trabajo['project_id']}/v{version}/marketing"
		cadena.evento("subida", "inicio", "Guardando los vídeos en la nube...")
		videos = []
		for v in r["videos"]:
			videos.append({"estilo": v["estilo"], "gancho": v["gancho"],
				"mp4": sb.subir(f"{carpeta}/{v['estilo']}.mp4", Path(v["mp4"])),
				"portada": sb.subir(f"{carpeta}/{v['estilo']}.jpg", Path(v["portada"]))})
		archivos = {"videos": videos, "publicacion": r["publicacion"], "redes": r["redes"], "voz": r["voz"],
			"zip": sb.subir(f"{carpeta}/marketing.zip", Path(r["zip"])), "version": version}
		if r.get("trailer"):
			archivos["trailer"] = sb.subir(f"{carpeta}/trailer_16x9.mp4", Path(r["trailer"]))
		cadena.evento("subida", "ok", "Vídeos guardados")
		## YouTube (si el usuario lo pidio): 3 Shorts y el trailer en su canal.
		modo_yt = str((trabajo.get("detail") or {}).get("youtube", "no"))
		if modo_yt in ("oculto", "publico"):
			archivos["youtube"] = _subir_youtube(sb, usuario, r, modo_yt)
		sb.rpc("complete_marketing_job", p_job=job, p_cost_usd=gasto.usd + r.get("usd_voz", 0.0), p_files=archivos)
		print(f"[trabajador] listo {job}: {len(videos)} videos (voz: {r['voz']})", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se devuelve al usuario
		traceback.print_exc()
		try:
			devuelto = sb.rpc("fail_job", p_job=job, p_error=str(e)[:400] or e.__class__.__name__, p_cost_usd=gasto.usd, p_refund=True)
			print(f"[trabajador] fallo {job}; devuelto={devuelto}", flush=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def _subir_youtube(sb: Supabase, usuario: str, r: dict, modo: str) -> dict:
	"""Sube los Shorts y el trailer. Un fallo de YouTube no estropea los videos ya hechos."""
	from marketing import youtube
	cadena.evento("youtube", "inicio", "Subiendo a tu canal de YouTube...")
	try:
		refresh = sb.rpc("youtube_token", p_user=usuario)
		if not refresh:
			raise youtube.ErrorYoutube("Tu canal de YouTube no esta conectado")
		token = youtube.acceso(str(refresh))
		es = r["redes"]["es"]
		etiquetas = (r["publicacion"].get("es", {}).get("hashtags") or [])
		subidos = []
		for v in r["videos"]:
			vid = youtube.subir(token, Path(v["mp4"]), f"{v['gancho']} #Shorts", es["shorts_descripcion"], etiquetas, modo)
			subidos.append({"estilo": v["estilo"], "id": vid, "url": f"https://youtube.com/shorts/{vid}"})
		if r.get("trailer"):
			titulo = r["publicacion"].get("es", {}).get("titulo") or es["shorts_titulo"].replace("#Shorts", "").strip()
			vid = youtube.subir(token, Path(r["trailer"]), f"{titulo} - Tráiler", es["shorts_descripcion"], etiquetas, modo)
			subidos.append({"estilo": "trailer", "id": vid, "url": f"https://youtu.be/{vid}"})
		cadena.evento("youtube", "ok", f"{len(subidos)} vídeos en tu canal de YouTube")
		return {"modo": modo, "videos": subidos}
	except Exception as e:  # noqa: BLE001
		cadena.evento("youtube", "aviso", f"No se pudo subir a YouTube: {str(e)[:160]}")
		return {"modo": modo, "error": str(e)[:300], "videos": []}


def _abrir_proyecto(sb: Supabase, trabajo: dict, tmp: Path) -> Path:
	previos = trabajo.get("project_files") or {}
	if not previos.get("proyecto"):
		raise RuntimeError("El juego no tiene proyecto guardado")
	cadena.evento("preparar", "inicio", "Abriendo tu juego...")
	zipf = sb.bajar(previos["proyecto"], tmp / "previo.zip")
	proyecto = tmp / Path(previos["proyecto"]).name.replace("_godot.zip", "")
	descomprimir_proyecto(zipf, proyecto)
	## Herramientas de QA al dia (capturas y clips) aunque el juego se fabricara con un kit anterior.
	for f in ("clip.gd", "clip.tscn", "capturas.gd", "capturas.tscn", "libre.gd", "libre.tscn"):
		shutil.copy2(cadena.KIT / "qa" / f, proyecto / "qa" / f)
	## Juego libre anterior al 8 dic: sin diseno.json; se rehace con el informe que dejo el estudio.
	inf = proyecto / "fabrica" / "informe.json"
	if not (proyecto / "fabrica" / "diseno.json").exists() and inf.exists():
		datos = json.loads(inf.read_text(encoding="utf-8"))
		titulo = str(previos.get("titulo") or datos.get("titulo") or "Mi juego")
		(proyecto / "fabrica" / "diseno.json").write_text(json.dumps(diseno_libre(titulo, datos, {}), indent=1, ensure_ascii=False),
			encoding="utf-8")
	cadena.godot(proyecto, "--import", timeout=600)
	return proyecto


def _llave_usuario(sb: Supabase, usuario: str, estudio: str, tmp: Path) -> dict:
	"""La llave de subida del usuario: se baja cifrada o, la primera vez, se crea y se guarda."""
	from play import firma
	ruta = f"{usuario}.llave"
	try:
		paquete = sb.bajar(ruta, tmp / "llave.bin", bucket="llaves").read_bytes()
		return firma.descifrar(paquete, tmp / "upload.jks")
	except RuntimeError as e:
		if "404" not in str(e) and "400" not in str(e) and "not_found" not in str(e).lower():
			raise
	llave = firma.crear(tmp / "upload.jks", estudio)
	(tmp / "llave.bin").write_bytes(firma.cifrar(llave))
	sb.subir(ruta, tmp / "llave.bin", bucket="llaves")
	sb.rpc("set_play_key", p_user=usuario, p_huella=llave["huella_sha256"])
	return llave


def url_privacidad(supabase_url: str, proyecto_id: str) -> str:
	"""1 - Con la web publica (ORQ_WEB = https://<usuario>.github.io/<repo>) la politica se ve como pagina;
	sin ella, el .html del almacen (Supabase lo sirve como texto plano salvo con dominio propio)."""
	web = os.environ.get("ORQ_WEB", "").rstrip("/")
	if web:
		return f"{web}/privacidad.html?j={proyecto_id}"
	return f"{supabase_url}/storage/v1/object/public/legal/{proyecto_id}/privacidad.html"


def atender_publicar(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Google Play: primera vez (.aab + guia + politica) o subida por la API."""
	from play import cuestionarios, publicador
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	d = trabajo.get("detail") or {}
	print(f"[trabajador] publicar {job} ({d.get('modo')}, {d.get('pista')})", flush=True)

	def avisar(ev: dict) -> None:
		ligero = {k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t")}
		sb.rpc("job_progress", p_job=job, p_event=ligero)

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_pub_"))
	try:
		proyecto = _abrir_proyecto(sb, trabajo, tmp)
		diseno = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
		llave = _llave_usuario(sb, usuario, d["estudio"], tmp)
		version = int(trabajo.get("project_version") or 1)
		codigo = max(int(d.get("version_code") or 0) + 1, version * 100)
		paquete = d.get("paquete") or cuestionarios.paquete_para(d["estudio"], diseno)
		url_priv = url_privacidad(sb.url, trabajo["project_id"])
		prep = publicador.preparar(proyecto, d["estudio"], d["correo"], llave, codigo, paquete, url_privacidad=url_priv,
			admob=d.get("admob"), tienda=d.get("tienda"))
		sb.subir(f"{trabajo['project_id']}/privacidad.html", Path(prep["privacidad"]), bucket="legal")
		sb.subir(f"{trabajo['project_id']}/privacidad.json", Path(prep["privacidad_json"]), bucket="legal")
		carpeta = f"{usuario}/{trabajo['project_id']}/v{version}/play"
		archivos = {"guia": prep["guia"], "privacidad_url": url_priv, "paquete": paquete, "huella_llave": prep["huella_llave"],
			"version_code": codigo, "aab": sb.subir(f"{carpeta}/{Path(prep['aab']).name}", Path(prep["aab"]))}
		play = {"paquete": paquete, "version_code": codigo, "huella_llave": prep["huella_llave"], "anuncios": bool(prep.get("anuncios"))}
		## Que hace el servidor con cada compra a medida (consumir, reconocer o suscripcion).
		from play import tienda as tienda_mod
		if prep.get("tienda"):
			play["productos"] = tienda_mod.cierres(prep["tienda"])
		if d.get("modo") == "subir":
			ultimo = (versiones.memoria(proyecto).get("historial") or [{}])[-1]
			nota = str(ultimo.get("resumen") or "Mejoras y correcciones.")[:450]
			r = publicador.subir(prep, d.get("pista", "alpha"), {"es": nota, "en": "Improvements and fixes."}, d["correo"])
			play.update({"estado": "borrador" if r["borrador"] else "subido", "pista": r["pista"], "subido_en": int(time.time())})
			archivos["resultado"] = {k: r[k] for k in ("version", "pista", "borrador", "imagenes")}
		else:
			play["estado"] = "primer_aab"
		sb.rpc("complete_publish_job", p_job=job, p_cost_usd=0.0, p_play=play, p_files=archivos)
		print(f"[trabajador] listo {job}: {paquete} v{codigo} ({play['estado']})", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se cuenta al usuario
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=str(e)[:400] or e.__class__.__name__, p_cost_usd=0.0, p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def cruzada(sb: "Supabase", usuario: str, sin: str = "") -> list[dict]:
	"""Otros juegos del mismo autor para la promocion cruzada: los de Google Play (ya subidos) y los
	del escaparate (se juegan en la web). Si algo falla, nada (nunca para la fabricacion)."""
	try:
		filas = json.loads(sb._peticion("GET", f"/rest/v1/projects?user_id=eq.{urllib.parse.quote(usuario)}&select=id,title,play&order=updated_at.desc&limit=20",
			None, "application/json") or b"[]")
		esc = json.loads(sb._peticion("GET", f"/rest/v1/escaparate?user_id=eq.{urllib.parse.quote(usuario)}&oculto=eq.false&select=project_id",
			None, "application/json") or b"[]")
	except Exception:  # noqa: BLE001
		return []
	en_web = {str(e["project_id"]) for e in esc}
	web = os.environ.get("ORQ_WEB", "").rstrip("/")
	out = []
	for p in filas:
		if str(p.get("id")) == sin or not p.get("title"):
			continue
		play = p.get("play") or {}
		if play.get("paquete") and play.get("estado") in ("subido", "produccion", "publicado"):
			out.append({"title": p["title"], "url": f"https://play.google.com/store/apps/details?id={play['paquete']}"})
		elif web and str(p["id"]) in en_web:
			out.append({"title": p["title"], "url": f"{web}/jugar.html?j={p['id']}"})
	return out[:6]


def atender_previa(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Vista previa gratis: solo el diseno (un minuto, ~0,01 $). Si falla no hay nada que devolver."""
	job = trabajo["job_id"]
	gasto = llm.Gasto()
	t0 = time.time()
	print(f"[trabajador] vista previa {job}: {trabajo['idea'][:80]}", flush=True)
	usuario = trabajo["user_id"]
	tmp = Path(tempfile.mkdtemp(prefix="orq_previa_"))
	try:
		## Diseno + niveles + boceto jugable con los dibujos provisionales (sin tarjeta grafica).
		diseno, boceto = None, None
		try:
			inf = cadena.fabricar(argparse.Namespace(
				idea=cadena.separar_estudio(trabajo["idea"])[0], salida=str(tmp), simulado=opciones.simulado, arte_simulado=True,
				comfy=opciones.comfy, crear=opciones.crear, editar=opciones.editar, lado=opciones.lado,
				semilla=int(job.replace("-", "")[:6], 16) % 100000, apk=False, capturas=False, web=opciones.web,
				ficha=False, clip=False, gasto=gasto, solo_boceto=True,
				boceto=lambda pck: sb.subir(f"{usuario}/{job}/boceto/index.pck", pck)))
			diseno, boceto = inf["diseno"], inf.get("boceto")
		except Exception as e:  # noqa: BLE001 - sin boceto, al menos el diseno
			print(f"[trabajador] vista previa sin boceto ({str(e)[:160]}): solo el diseno", flush=True)
		if diseno is None:
			diseno, _ = cadena.disenar_previa(cadena.separar_estudio(trabajo["idea"])[0], opciones.simulado, gasto)
		sb.rpc("complete_preview_job", p_job=job, p_spec=diseno, p_cost_usd=coste_real(gasto, t0), p_boceto=boceto)
		print(f"[trabajador] vista previa lista {job}: {diseno.get('titulo')} (boceto: {'si' if boceto else 'no'})", flush=True)
	except Exception as e:  # noqa: BLE001 - se cierra como fallida; no habia cobro
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=str(e)[:400] or e.__class__.__name__, p_cost_usd=coste_real(gasto, t0), p_refund=False)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar la vista previa {job}: {e2}", flush=True)
	finally:
		shutil.rmtree(tmp, ignore_errors=True)


## Huellas de los juegos a medida ya hechos: el siguiente no puede parecerse a ninguno.
HUELLAS_LIBRE = Path(__file__).resolve().parent / "libre" / "huellas.json"


def diseno_libre(titulo: str, inf: dict, entrevista: dict) -> dict:
	"""8 dic: un juego libre tambien se publica, se monetiza y se promociona. Publicar (play/), la ficha y los videos de
	redes leen fabrica/diseno.json: aqui se rellena con lo que dejo el estudio al terminar (tienda y ficha)."""
	f = inf.get("ficha") if isinstance(inf.get("ficha"), dict) else {}
	t = inf.get("tienda") if isinstance(inf.get("tienda"), dict) else {}
	publico = " ".join(str(entrevista.get(k, "")) for k in ("publico", "para_quien", "edad")).lower()
	infantil = bool(f.get("infantil")) or any(x in publico for x in ("niño", "nino", "infantil", "peque"))
	enemigos = [str(e)[:40] for e in (f.get("enemigos") or []) if str(e).strip()][:6]
	return {"titulo": titulo, "libre": True, "genero": "libre", "ficha": f, "lema": str(t.get("lema") or "")[:80],
		"titulares": [str(x)[:60] for x in (t.get("titulares") or [])][:6], "resumen": str(inf.get("resumen") or "")[:3800],
		"publico": "infantil" if infantil else "general", "violencia": f.get("violencia") if f.get("violencia") in ("no", "fantasia") else "fantasia",
		"heroe": {"nombre": str(f.get("protagonista") or titulo)[:40]}, "enemigos": [{"nombre": e} for e in enemigos],
		"coleccionable": {"nombre_plural": str(f.get("coleccionable") or "puntos")[:30]}, "niveles": [{}, {}, {}], "dificultad": "normal"}


def atender_libre(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Juego a medida: el Agente Estudio lo crea entero desde la idea y la entrevista, contando cada paso a
	la app (frases, fotos del arte y de las pruebas, bocetos jugables). Al final: APK, web, icono y proyecto."""
	from libre import agente
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	_comfy(opciones)
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:700]
	horizontal = "horizontal" in entrevista.get("orientacion", "").lower()
	gasto_t0 = time.time()
	avisar = oyente_progreso(sb, job, ("paso", "estado", "mensaje", "t", "titulo", "boceto", "arte", "foto", "fotos"))
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_libre_"))
	estudio = None
	try:
		proyecto = tmp / "juego"
		titulo = (entrevista.get("titulo") or "Mi juego")[:40]
		## Cambio con palabras sobre un juego a medida ya hecho (8 dic): se parte de su proyecto y el estudio hace solo
		## lo que se pide; sale como versión nueva del mismo juego.
		previos = trabajo.get("project_files") or {}
		cambio_libre = str(detalle.get("cambio") or "").strip() if trabajo.get("project_id") and previos.get("proyecto") else ""
		if cambio_libre:
			descomprimir_proyecto(sb.bajar(previos["proyecto"], tmp / "previo.zip"), proyecto)
			titulo = str(previos.get("titulo") or titulo)[:40]
		else:
			agente.preparar(proyecto, titulo, idea, horizontal=horizontal)
		if os.environ.get("ORQ_SANDBOX"):
			import cambio
			cadena.SANDBOX = cambio._sandbox_listo(proyecto)
		huellas = json.loads(HUELLAS_LIBRE.read_text(encoding="utf-8")) if HUELLAS_LIBRE.exists() else []

		def subir(local: Path, nombre: str) -> str | None:
			return sb.subir(f"{usuario}/{job}/{nombre}", local)
		## Estudio Pro (juegos complejos o de PC): mas presupuesto, turnos y criticas; lo pide el encargo.
		pro = bool(detalle.get("pro"))
		## Prueba rápida (8 dic): un primer juego jugable por muy poco para verlo antes de pagar el completo. Lo piensa el
		## modelo grande una vez (plan maestro) y lo construye el pequeño (Haiku, ~20 veces más barato), con pocos turnos,
		## una sola crítica y sin APK.
		## De la prueba rápida al juego completo (8 dic): se parte de la prueba con el presupuesto y los turnos del completo.
		completar = bool(cambio_libre) and bool(detalle.get("completar"))
		rapido = (bool(detalle.get("rapido")) or bool(cambio_libre)) and not pro and not completar
		tope = float((os.environ.get("ORQ_TOPE_PRO_USD") or "25") if pro else (os.environ.get("ORQ_TOPE_RAPIDO_USD") or "0.8") if rapido
			else (os.environ.get("ORQ_TOPE_LIBRE_USD") or "2.85"))
		## 15 dic: el completo deja 0,15 $ para el tráiler profesional (plano animado con IA), así el total sigue en 3 $.
		pequeno = bool(cambio_libre) and bool(detalle.get("pequeno")) and not completar
		if cambio_libre and not completar:
			tope = float(os.environ.get("ORQ_TOPE_CAMBIO_LIBRE_USD") or "0.6")
		if pequeno:
			tope = float(os.environ.get("ORQ_TOPE_RETOQUE_LIBRE_USD") or "0.15")
		estudio = agente.Estudio(proyecto, idea, titulo, tope, huellas, tmp / "estudio", entrevista=entrevista, subir=subir,
			boceto=bool(opciones.web), horizontal=horizontal, pro=pro, barato=True if rapido else _barato(detalle))
		if rapido:
			estudio.max_turnos = int(os.environ.get("ORQ_TURNOS_RAPIDO") or "45")
			estudio.max_criticas = 1
			estudio.max_experto = 1
		if pequeno:
			## Retoque rápido (14 dic): el modelo pequeño, sin crítico, experto ni exigencia de jugo (es un retoque, no un
			## juego nuevo); si no le basta, falla y se devuelven las tuercas.
			estudio.max_turnos = 20
			estudio.max_criticas = 0
			estudio.max_experto = 0
			estudio.rechazos_jugo = 99
			estudio.sin_plan = True
		estudio.cambio = cambio_libre
		estudio.completar = completar
		estudio.rapido = rapido and not cambio_libre
		inf = estudio.ejecutar()
		## 8 dic: una prueba rápida que se queda sin tiempo o presupuesto con el bot aún atascado no se pierde: si ya hubo
		## una versión jugable (boceto), se entrega esa y el proyecto tal como quedó, para jugarla o hacerla completa.
		parcial = not inf.get("ok") and rapido and not cambio_libre and estudio.bocetos > 0
		if not inf.get("ok") and not parcial:
			raise cadena.ErrorCadena("El estudio no pudo terminar el juego" + (f": {inf['error']}" if inf.get("error") else " (no pasó las pruebas)"))
		## El informe trae siempre un titulo (el del encargo si no hubo terminar): «Mi juego» tambien cuenta como sin titulo.
		## 13 dic: también en un juego completo que se cierra solo al acabarse el presupuesto (el cierre automático no
		## pasa por terminar() y salía «Mi juego»); en un cambio se queda el título que ya tenía.
		if not cambio_libre and str(inf.get("titulo") or "Mi juego").strip() in ("", "Mi juego"):
			## Sin terminar() no hay titulo: uno corto con el modelo barato (fraccion de centimo) en vez de «Mi juego».
			try:
				r = agente._llamar_texto("Pon un titulo corto y comercial (2 a 4 palabras, en espanol) a este juego. "
					"Responde solo con el titulo, sin comillas.", f"{idea}\n{json.dumps(entrevista, ensure_ascii=False)[:800]}",
					estudio.gasto, agente.MODELO_BARATO, 40)
				t = "".join(b.get("text", "") for b in r.get("content", []) if b.get("type") == "text").strip().strip('"«»').splitlines()[0]
				if 2 <= len(t) <= 40:
					inf["titulo"] = t
			except Exception as e:  # noqa: BLE001
				print(f"[titulo] {e}", flush=True)
		if parcial:
			cadena.evento("fin", "aviso", "No me ha dado tiempo a pulirlo entero: te dejo la última versión que funcionaba. "
				"Al hacerlo completo termino lo que falta.")
		titulo = str(inf.get("titulo") or titulo)
		## 15 dic: el nombre de la ficha es el que se ve en la pantalla de inicio del juego (Gata Ramen salía con dos).
		if not cambio_libre:
			try:
				from libre import titulo as titulo_juego
				visto = titulo_juego.elegir(proyecto, titulo)
				if visto != titulo:
					print(f"[titulo] «{titulo}» -> «{visto}» (el que se ve en el juego)", flush=True)
					titulo = visto
			except Exception as e:  # noqa: BLE001
				print(f"[titulo en pantalla] {e}", flush=True)
		slug = re.sub(r"[^a-z0-9]+", "_", titulo.lower()).strip("_")[:24] or "juego"
		cadena.ajustar_proyecto(proyecto, titulo, slug)
		(proyecto / "fabrica").mkdir(exist_ok=True)
		(proyecto / "fabrica" / "diseno.json").write_text(json.dumps(diseno_libre(titulo, inf, entrevista), indent=1, ensure_ascii=False),
			encoding="utf-8")
		icono = proyecto / "assets" / "libre" / "icono.png"
		if icono.exists():
			from PIL import Image
			Image.open(icono).convert("RGBA").resize((512, 512)).save(proyecto / "icon.png")
		apk = None
		if not rapido or cambio_libre:
			cadena.evento("apk", "inicio", "Empaquetando el APK para Android...")
			apk = cadena.exportar_apk(proyecto, slug) if opciones.apk else None
			cadena.evento("apk", "ok", "APK listo")
		web = cadena.exportar_web(proyecto) if opciones.web and not parcial else None
		version = int(trabajo.get("project_version") or previos.get("version") or 1) + 1 if cambio_libre else 1
		carpeta = f"{usuario}/{trabajo['project_id']}/v{version}" if cambio_libre else f"{usuario}/{job}/v1"
		cadena.evento("subida", "inicio", "Guardando tu juego en la nube...")
		archivos: dict = {"capturas": [], "version": version, "libre": True, "titulo": titulo,
			**({"rapido": True} if rapido and not cambio_libre else {})}
		## 7 dic: un APK de más de 49 MB no cabe en el almacén (límite de Supabase) y tumbaba el juego entero después de
		## hora y media y 6 $ de trabajo. Ahora el juego se entrega igual (se juega en la app y en el navegador) y el APK
		## se avisa como pendiente; solo falla si tampoco cabe la versión para jugar.
		if apk and apk.stat().st_size <= LIMITE_SUBIDA:
			archivos["apk"] = sb.subir(f"{carpeta}/{apk.name}", apk)
		elif apk:
			archivos["apk_grande_mb"] = round(apk.stat().st_size / 1048576)
			cadena.evento("apk", "info", f"El APK pesa {archivos['apk_grande_mb']} MB y no cabe en la nube: el juego se puede jugar ya; el APK se prepara aparte")
		if web:
			if web.stat().st_size > LIMITE_SUBIDA:
				raise cadena.ErrorCadena(f"El juego pesa {web.stat().st_size // 1048576} MB y no cabe en la nube (máximo {LIMITE_SUBIDA // 1048576} MB)")
			archivos["web"] = sb.subir(f"{carpeta}/web/index.pck", web)
		if parcial:
			archivos["web"] = f"{usuario}/{job}/boceto/index.pck"
			archivos["incompleto"] = True
		for f in sorted((proyecto / "build" / "libre_fotos").glob("*.png"))[:6]:
			archivos["capturas"].append(sb.subir(f"{carpeta}/capturas/{f.name}", f))
		archivos["icono"] = sb.subir(f"{carpeta}/icono.png", proyecto / "icon.png")
		## Lo que el crítico vio y no dio tiempo a arreglar (14 dic): la ficha y Chispa lo proponen como retoque.
		if inf.get("pendiente"):
			archivos["pendiente"] = [str(x)[:160] for x in inf["pendiente"]][:3]
		## Ficha de Google Play (el boton «Ficha» de la app): capturas con titular, grafico destacado, icono y
		## textos. No para el juego si algo falla.
		cadena.evento("ficha", "inicio", "Preparando la ficha para Google Play...")
		try:
			import zipfile
			from play import kit_tienda
			kit = kit_tienda.generar(proyecto, titulo, inf.get("tienda"), tmp / "tienda")
			lema = str((inf.get("tienda") or {}).get("lema") or "")[:80]
			(tmp / "tienda" / "textos.txt").write_text(f"Titulo: {titulo}\n\nDescripcion breve: {lema}\n\nDescripcion: {inf.get('resumen', '')}\n",
				encoding="utf-8")
			zf = tmp / "ficha_google_play.zip"
			with zipfile.ZipFile(zf, "w", zipfile.ZIP_DEFLATED) as z:
				for f in kit["capturas"]:
					z.write(f, f"capturas/{f.name}")
				if kit["destacada"]:
					z.write(kit["destacada"], "grafico_destacado_1024x500.png")
				z.write(proyecto / "icon.png", "icono_512.png")
				z.write(tmp / "tienda" / "textos.txt", "textos.txt")
			archivos["ficha"] = sb.subir(f"{carpeta}/ficha_google_play.zip", zf)
			cadena.evento("ficha", "ok", "Ficha de la tienda lista: icono, gráfico destacado, capturas y textos")
		except Exception as e:  # noqa: BLE001
			print(f"[trabajador] ficha de tienda: {e}", flush=True)
			cadena.evento("ficha", "aviso", "No se pudo preparar la ficha de la tienda")
			kit = None
		## Trailer automatico (slideshow con zoom de las mismas capturas + cartel final + musica si el
		## juego tiene). No para el juego si algo falla; sin ffmpeg o sin capturas, simplemente no hay trailer.
		if kit and kit.get("capturas"):
			cadena.evento("trailer", "inicio", "Montando el tráiler del juego...")
			try:
				from play import trailer
				if rapido:
					clip = trailer.generar(proyecto, titulo, kit["capturas"], tmp / "trailer", horizontal=horizontal)
				else:
					## Juego completo (15 dic): inicio animado con IA del arte del juego + partida real grabada + cierre.
					from arte.runpod import cliente as hacer_cliente
					try:
						cli_tr = hacer_cliente(_comfy(opciones))
					except Exception as e:  # noqa: BLE001
						print(f"[trailer] sin GPU: {e}", flush=True)
						cli_tr = None
					clip = trailer.generar_pro(proyecto, titulo, kit["capturas"], tmp / "trailer", horizontal=horizontal, cli=cli_tr,
						protagonista=str(((inf.get("ficha") if isinstance(inf.get("ficha"), dict) else {}) or {}).get("protagonista") or ""))
				if clip:
					archivos["trailer"] = sb.subir(f"{carpeta}/trailer.mp4", clip)
					cadena.evento("trailer", "ok", "Tráiler listo")
				else:
					cadena.evento("trailer", "aviso", "No se pudo montar el tráiler")
			except Exception as e:  # noqa: BLE001
				print(f"[trabajador] trailer: {e}", flush=True)
				cadena.evento("trailer", "aviso", "No se pudo montar el tráiler")
		(proyecto / "fabrica" / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
		archivos["informe"] = sb.subir(f"{carpeta}/informe.json", proyecto / "fabrica" / "informe.json")
		nombre = slug + "_godot.zip"
		archivos["proyecto"] = sb.subir(f"{carpeta}/{nombre}", comprimir_proyecto(proyecto, tmp / nombre))
		cadena.evento("subida", "ok", "Juego guardado")
		spec = {"titulo": titulo, "libre": True, "resumen": inf.get("resumen", ""), "huella": inf.get("huella", {}), "entrevista": entrevista}
		coste = round(float(inf.get("usd") or 0) + (time.time() - gasto_t0) * CPU_USD_SEG, 4)
		if cambio_libre:
			sb.rpc("complete_change_job", p_job=job, p_cost_usd=coste, p_units=0, p_title=titulo,
				p_spec={**spec, "cambio": cambio_libre[:300]}, p_files=archivos, p_version=version)
		else:
			sb.rpc("complete_game_job", p_job=job, p_cost_usd=coste, p_units=0, p_title=titulo, p_spec=spec, p_files=archivos)
		## La huella se guarda para que el siguiente juego no se le parezca.
		if inf.get("huella") and not cambio_libre:
			HUELLAS_LIBRE.write_text(json.dumps((huellas + [inf["huella"]])[-40:], ensure_ascii=False, indent=1), encoding="utf-8")
		if not parcial:
			borrar_seguro(sb, [f"{usuario}/{job}/boceto/index.pck"])
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
		print(f"[trabajador] juego a medida listo {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se devuelve al usuario
		traceback.print_exc()
		motivo = (str(e)[:400] or e.__class__.__name__)
		coste = round((estudio.usd() if estudio else 0.0) + (time.time() - gasto_t0) * CPU_USD_SEG, 4)
		try:
			sb.rpc("fail_job", p_job=job, p_error=motivo, p_cost_usd=coste, p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_creacion(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Web, app o automatizacion a medida (30 nov): la receta del Estudio que toca la crea y la prueba; se guarda la
	vista previa en un archivo (la app la abre en un marco aislado), la carpeta lista para subir y las capturas."""
	import zipfile
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	_comfy(opciones)
	formato = str(detalle.get("modo"))
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	titulo = (entrevista.get("nombre") or {"web": "Mi web", "app": "Mi app", "flujo": "Mi automatización"}[formato])[:40]
	t0 = time.time()
	avisar = oyente_progreso(sb, job, ("paso", "estado", "mensaje", "t", "titulo", "foto", "fotos"))
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix=f"orq_{formato}_"))
	estudio = None
	try:
		carpeta = tmp / "obra"
		pro = bool(detalle.get("pro"))
		tope = float(os.environ.get(f"ORQ_TOPE_{formato.upper()}_USD") or {"web": "4", "app": "8", "flujo": "1.5"}[formato])
		## Nunca más de lo que se pagó (7 dic): una app de 400 tuercas tenía un tope de 8 $.
		pagado = detalle.get("tuercas")
		if isinstance(pagado, (int, float)) and pagado > 0:
			tope = min(tope, max(0.5, pagado * USD_POR_TUERCA * 0.85))
		## Cambio sobre una web o app ya entregada (6 dic): se parte de su fuente y sale como versión nueva del mismo proyecto.
		cambio = str(detalle.get("cambio") or "").strip()
		version = 1
		if cambio:
			if formato not in ("web", "app") or not trabajo.get("project_id"):
				raise cadena.ErrorCadena("Solo se pueden pedir cambios a webs y apps ya entregadas")
			previos = trabajo.get("project_files") or {}
			version = int(trabajo.get("project_version") or previos.get("version") or 1) + 1
			titulo = str(previos.get("titulo") or titulo)[:60]
			cadena.evento("preparar", "inicio", "Abriendo lo que ya tienes...")
			_restaurar_fuente(sb, previos, carpeta, tmp, formato)
			tope = float(os.environ.get(f"ORQ_TOPE_CAMBIO_{formato.upper()}_USD") or {"web": "1.2", "app": "2"}[formato])
		## Retoques a mano (7 dic): textos, contacto y fotos que cambio el dueno, sin IA y gratis.
		retoque = detalle.get("retoque") if cambio else None
		inf: dict = {}
		if isinstance(retoque, dict):
			from web import retoque as retocar
			from web import estudio_web
			from apps import estudio_app
			fotos = []
			for i, fd in enumerate((retoque.get("fotos") or [])[:8]):
				if isinstance(fd, dict) and fd.get("subida") and fd.get("ruta"):
					local = tmp / f"subida_{i}"
					sb.bajar(str(fd["subida"]), local, bucket="referencias")
					fotos.append((str(fd["ruta"]), local))
			cadena.evento("diseno", "inicio", "Poniendo tus retoques...")
			r = retocar.aplicar(carpeta, list(retoque.get("textos") or []), fotos)
			if not r["hechos"] and not r["fotos"]:
				raise cadena.ErrorCadena("No he encontrado en tu web los textos que cambiaste (puede que ya fueran distintos)")
			cadena.evento("diseno", "ok", f"Cambiados {len(r['hechos'])} textos y {len(r['fotos'])} fotos"
				+ (f"; no encontré {len(r['no_encontrados'])}" if r["no_encontrados"] else ""))
			inf = {"ok": True, "titulo": titulo, "resumen": str(previos.get("resumen") or ""), "usd": 0.0, "retoque": r}
		elif formato == "flujo":
			from flujos import estudio_flujo
			estudio = estudio_flujo.EstudioFlujo(carpeta, idea, titulo, tope, tmp / "estudio", entrevista=entrevista, pro=pro)
		elif formato == "app":
			from apps import estudio_app
			if not cambio:
				estudio_app.preparar(carpeta, titulo)
			estudio = estudio_app.EstudioApp(carpeta, idea, titulo, tope, tmp / "estudio", entrevista=entrevista, pro=pro, barato=_barato(detalle), cambio=cambio)
		else:
			from web import estudio_web
			if not cambio:
				estudio_web.preparar(carpeta)
			estudio = estudio_web.EstudioWeb(carpeta, idea, titulo, tope, tmp / "estudio", entrevista=entrevista, pro=pro, barato=_barato(detalle), cambio=cambio)
		if formato in ("web", "app") and not cambio and estudio is not None:
			plan = detalle.get("plan")
			if isinstance(plan, dict) and plan:
				estudio.plan_aprobado = (json.dumps(plan, ensure_ascii=False)[:5000]
					+ (("\nMaqueta de la portada que vio (HTML de referencia; las imagenes eran provisionales):\n"
						+ str(detalle.get("maqueta") or "")[:20000]) if detalle.get("maqueta") else ""))
				cadena.evento("diseno", "info", "Sigo el plan que aprobaste en la vista previa")
			if detalle.get("nivel") == "rapida":
				## Primera versión rápida (14 dic): la construye el modelo pequeño con el plan del grande, pocos turnos y una
				## sola crítica; se entrega en cuanto funciona. Tope a la medida de lo que se cobra.
				from libre import agente
				estudio.nivel = "rapida"
				estudio.tope = min(estudio.tope, float(os.environ.get(f"ORQ_TOPE_{formato.upper()}_RAPIDA_USD") or {"web": "0.25", "app": "0.35"}[formato]))
				if not estudio.pro:
					estudio.barato = True
					estudio.modelo = agente.MODELO_BARATO
					estudio.contexto_max = agente.CONTEXTO_MAX_BARATO
				estudio.max_turnos = min(estudio.max_turnos, 30 if formato == "web" else 40)
				estudio.max_criticas = 1
				estudio.max_experto = 1
				estudio.rapido = True
			if detalle.get("nivel") == "esencial":
				estudio.nivel = "esencial"
				estudio.tope = min(estudio.tope, float(os.environ.get(f"ORQ_TOPE_{formato.upper()}_ESENCIAL_USD") or {"web": "1.0", "app": "1.6"}[formato]))
				estudio.max_turnos = min(estudio.max_turnos, 70 if formato == "web" else 100)
				estudio.max_criticas = min(estudio.max_criticas, 2)
		if cambio and estudio is not None and detalle.get("completar"):
			## De la primera versión rápida a la completa (14 dic): parte de ella con el presupuesto y los turnos de la completa.
			estudio.tope = float(os.environ.get(f"ORQ_TOPE_{formato.upper()}_USD") or {"web": "4", "app": "8"}[formato])
			pagado_c = detalle.get("tuercas")
			if isinstance(pagado_c, (int, float)) and pagado_c > 0:
				estudio.tope = min(estudio.tope, max(0.5, pagado_c * USD_POR_TUERCA * 0.85))
			estudio.texto_inicio = "Parto de tu primera versión para hacer la completa"
		elif cambio and estudio is not None and detalle.get("pequeno"):
			## Retoque rápido (14 dic): un cambio pequeño en un par de minutos y por muy poco. Lo hace el modelo pequeño, sin
			## crítico ni experto; si no le da para tanto, falla y se devuelven las tuercas.
			from libre import agente
			estudio.tope = float(os.environ.get("ORQ_TOPE_RETOQUE_USD") or "0.12")
			if not estudio.pro:
				estudio.barato = True
				estudio.modelo = agente.MODELO_BARATO
				estudio.contexto_max = agente.CONTEXTO_MAX_BARATO
			estudio.max_turnos = 16
			estudio.max_criticas = 0
			estudio.max_experto = 0
			estudio.sin_plan = True
			estudio.texto_inicio = "Hago tu retoque"
		elif cambio and estudio is not None:
			estudio.max_turnos = min(estudio.max_turnos, 50)
			estudio.max_criticas = 1
			estudio.texto_inicio = "Leyendo lo que ya tienes para hacer tu cambio"
		if estudio is not None:
			inf = estudio.ejecutar()
		if not inf.get("ok"):
			raise cadena.ErrorCadena("El estudio no pudo terminarlo" + (f": {inf['error']}" if inf.get("error") else " (no pasó las pruebas)"))
		titulo = str(inf.get("titulo") or titulo)[:60]
		destino = f"{usuario}/{trabajo['project_id']}/v{version}" if cambio else f"{usuario}/{job}/v1"
		cadena.evento("subida", "inicio", "Guardándolo en la nube...")
		archivos: dict = {"formato": formato, "titulo": titulo, "capturas": [], "version": version, "resumen": str(inf.get("resumen", ""))[:400]}
		## Sigue siendo «primera versión» tras un retoque o cambio (14 dic: la peluquería perdió su «Hacer la versión
		## completa» al retocar el botón); deja de serlo al completarla.
		if (detalle.get("nivel") == "rapida" and not cambio) or (cambio and not detalle.get("completar")
				and (trabajo.get("project_files") or {}).get("rapida")):
			archivos["rapida"] = True
		if formato == "flujo":
			archivos["flujo"] = sb.subir(f"{destino}/flujo.json", carpeta / "flujo.json")
		else:
			from web import vista
			publicada = estudio_app.publicar(carpeta) if formato == "app" else estudio_web.publicar(carpeta)
			fv = tmp / "vista.json"
			fv.write_text(json.dumps(vista.empaquetar(publicada), ensure_ascii=False), encoding="utf-8")
			archivos["vista"] = sb.subir(f"{destino}/vista.json", fv)
			zf = tmp / "sitio.zip"
			with zipfile.ZipFile(zf, "w", zipfile.ZIP_DEFLATED) as z:
				for f in sorted(publicada.rglob("*")):
					if f.is_file():
						z.write(f, f.relative_to(publicada).as_posix())
			if formato == "app":
				cfg_app = json.loads((carpeta / "libre" / "orq" / "config.json").read_text(encoding="utf-8"))
				archivos["esquema"] = cfg_app.get("esquema", {})
			archivos["sitio"] = sb.subir(f"{destino}/{re.sub(r'[^a-z0-9]+', '_', titulo.lower()).strip('_')[:30] or 'sitio'}.zip", zf)
			## La fuente (libre/ y assets/, sin build): para poder pedirle cambios luego partiendo de lo que hay.
			ff = tmp / "fuente.zip"
			with zipfile.ZipFile(ff, "w", zipfile.ZIP_DEFLATED) as z:
				for sub in ("libre", "assets"):
					for f in sorted((carpeta / sub).rglob("*")) if (carpeta / sub).exists() else []:
						if f.is_file():
							z.write(f, f.relative_to(carpeta).as_posix())
			archivos["fuente"] = sb.subir(f"{destino}/fuente.zip", ff)
			for f in sorted((carpeta / "build" / "libre_fotos").glob("*_1.png"))[:6]:
				archivos["capturas"].append(sb.subir(f"{destino}/capturas/{f.name}", f))
			if not archivos["capturas"] and cambio:
				archivos["capturas"] = list((trabajo.get("project_files") or {}).get("capturas") or [])
		(tmp / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
		archivos["informe"] = sb.subir(f"{destino}/informe.json", tmp / "informe.json")
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": formato, "resumen": inf.get("resumen", ""), "huella": inf.get("huella", {}), "entrevista": entrevista}
		coste = round(float(inf.get("usd") or 0) + (time.time() - t0) * CPU_USD_SEG, 4)
		if cambio:
			sb.rpc("complete_change_job", p_job=job, p_cost_usd=coste, p_units=0, p_title=titulo, p_spec={**spec, "cambio": cambio[:300]},
				p_files=archivos, p_version=version)
		else:
			sb.rpc("complete_game_job", p_job=job, p_cost_usd=coste, p_units=0, p_title=titulo, p_spec=spec, p_files=archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
		print(f"[trabajador] {formato} lista {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se devuelve al usuario
		traceback.print_exc()
		coste = round((estudio.usd() if estudio else 0.0) + (time.time() - t0) * CPU_USD_SEG, 4)
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=coste, p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


## Cambios en canciones, vídeos, libros, cómics, pódcast y arte (6 dic): el encargo lleva detail.cambio y el proyecto.
## La receta se rehace guiada por el cambio (sin olvidar el encargo de origen) y sale como versión nueva del mismo.
def _con_cambio(trabajo: dict, entrevista: dict) -> dict:
	cambio = str((trabajo.get("detail") or {}).get("cambio") or "").strip()
	if not cambio:
		return entrevista
	from en_vivo import con_cambios
	return con_cambios(entrevista, cambio)


def _version(trabajo: dict) -> int:
	if (trabajo.get("detail") or {}).get("cambio") and trabajo.get("project_id"):
		return int(trabajo.get("project_version") or (trabajo.get("project_files") or {}).get("version") or 1) + 1
	return 1


def _destino(trabajo: dict) -> str:
	if (trabajo.get("detail") or {}).get("cambio") and trabajo.get("project_id"):
		return f"{trabajo['user_id']}/{trabajo['project_id']}/v{_version(trabajo)}"
	return f"{trabajo['user_id']}/{trabajo['job_id']}/v1"


def _completar(sb: "Supabase", trabajo: dict, coste: float, titulo: str, spec: dict, archivos: dict) -> None:
	detalle = trabajo.get("detail") or {}
	if llm.CRITICAS:
		spec = {**spec, "criticas": llm.CRITICAS[-4:]}
	if detalle.get("cambio") and trabajo.get("project_id"):
		sb.rpc("complete_change_job", p_job=trabajo["job_id"], p_cost_usd=coste, p_units=0, p_title=titulo,
			p_spec={**spec, "cambio": str(detalle["cambio"])[:300]}, p_files=archivos, p_version=_version(trabajo))
	else:
		sb.rpc("complete_game_job", p_job=trabajo["job_id"], p_cost_usd=coste, p_units=0, p_title=titulo, p_spec=spec, p_files=archivos)


def _comfy(opciones: argparse.Namespace) -> str:
	"""Dónde se pinta: ORQ_COMFY o, en la fábrica de RunPod, el endpoint de imágenes de las opciones (6 dic: sin esto las
	recetas nuevas pedían a «/prompt» sin servidor)."""
	c = os.environ.get("ORQ_COMFY") or getattr(opciones, "comfy", "") or ""
	if c and not os.environ.get("ORQ_COMFY"):
		os.environ["ORQ_COMFY"] = c
	return c

def _restaurar_fuente(sb: "Supabase", previos: dict, carpeta: Path, tmp: Path, formato: str) -> None:
	"""Deja en carpeta la web o app entregada (libre/ y assets/) para cambiarla. Las anteriores al 6 dic no guardaban la
	fuente: se rehace desde el sitio publicado (las imágenes vuelven a assets/ y las rutas a ../assets/)."""
	import zipfile
	carpeta.mkdir(parents=True, exist_ok=True)
	if previos.get("fuente"):
		with zipfile.ZipFile(sb.bajar(previos["fuente"], tmp / "fuente_previa.zip")) as z:
			z.extractall(carpeta)
	elif previos.get("sitio"):
		sitio = tmp / "sitio_previo"
		with zipfile.ZipFile(sb.bajar(previos["sitio"], tmp / "sitio_previo.zip")) as z:
			z.extractall(sitio)
		if (sitio / "assets").exists():
			shutil.move(str(sitio / "assets"), str(carpeta / "assets"))
		shutil.move(str(sitio), str(carpeta / "libre"))
		for f in (carpeta / "libre").rglob("*"):
			if f.suffix in (".html", ".css", ".js", ".json", ".webmanifest"):
				t = f.read_text(encoding="utf-8", errors="replace")
				f.write_text(re.sub(r'(?<![./\w])assets/', "../assets/", t), encoding="utf-8")
	else:
		raise cadena.ErrorCadena("No encuentro los archivos de lo que se entregó")
	for d in ("libre", "assets", "build"):
		(carpeta / d).mkdir(parents=True, exist_ok=True)
	if formato == "app":
		from apps import estudio_app
		orq = carpeta / "libre" / "orq"
		orq.mkdir(parents=True, exist_ok=True)
		for f in estudio_app.ORQ.iterdir():
			if f.is_file() and not (orq / f.name).exists():
				shutil.copy(f, orq / f.name)


def atender_cancion(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Canción con voz (30 nov): letra y estilo con IA, voz y música en ACE-Step (RunPod), el bot oyente (Whisper) elige
	la toma que mejor se entiende, máster a -14 LUFS, portada 3000x3000 y vídeo con la letra sincronizada."""
	from arte.runpod import cliente as hacer_cliente
	from cancion import estudio_cancion as ec
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_cancion_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	try:
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		flujo = json.loads((Path(__file__).resolve().parent / "plantillas" / "runpod" / "musica_acestep.json").read_text(encoding="utf-8"))
		previos = trabajo.get("project_files") or {}
		dibujar = lambda p: ec.dibujar_runpod(cli, p)  # noqa: E731
		if detalle.get("ajuste") and trabajo.get("project_id"):
			## Cambios sobre una canción hecha (7 dic): letra o título a mano, otro estilo u otra portada. Solo se vuelve a
			## cantar si cambian la letra o el estilo; si no, se reutiliza el audio que había.
			if not previos.get("fuente"):
				raise ValueError("Esta canción es de antes de poder cambiarla por partes: pide un cambio completo")
			carpeta = tmp / "cancion"
			c, arte = ec.cargar_fuente(sb.bajar(previos["fuente"], tmp / "fuente.zip"), carpeta)
			c, arte_nuevo, cantar, hecho = ec.ajustar(c, detalle["ajuste"], gasto, dibujar, vivo.avisar)
			if not hecho:
				raise ValueError("No había nada que cambiar")
			cadena.evento("diseno", "ok", " · ".join(hecho)[:200])
			previo = None if cantar else sb.bajar(previos["audio"], carpeta / "previo.mp3")
			grabado = ec.grabar_y_montar(c, carpeta, cli, flujo, previo, vivo.avisar, semilla=abs(hash(job)) % 90000)
			inf = ec.terminar(c, carpeta, arte_nuevo or arte, grabado, vivo.avisar)
		else:
			inf = ec.crear(idea, entrevista, tmp / "cancion", cli, flujo, dibujar, gasto,
				avisar=vivo.avisar, preguntar=vivo.preguntar, semilla=abs(hash(job)) % 90000)
		titulo = str(inf["titulo"])[:60]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando tu canción...")
		nombre = re.sub(r"[^a-z0-9]+", "_", titulo.lower()).strip("_")[:30] or "cancion"
		archivos: dict = {"formato": "cancion", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400],
			"audio": sb.subir(f"{destino}/{nombre}.mp3", inf["mp3"]),
			"portada": sb.subir(f"{destino}/portada_3000.jpg", inf["portada"]), "video": sb.subir(f"{destino}/video_letra.mp4", inf["video"]),
			"letra": sb.subir(f"{destino}/letra.txt", inf["letra"]), "ficha_musica": sb.subir(f"{destino}/ficha.json", inf["ficha"]),
			"fuente": sb.subir(f"{destino}/fuente.zip", inf["fuente"]), "cancion_json": sb.subir(f"{destino}/cancion.json", inf["cancion"])}
		## WAV: el nuevo si se ha cantado; si no, el que había.
		archivos["wav"] = sb.subir(f"{destino}/{nombre}.wav", inf["wav"]) if inf.get("wav") else previos.get("wav")
		from PIL import Image
		ico = tmp / "icono.png"
		Image.open(inf["portada"]).convert("RGB").resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		cadena.evento("subida", "ok", "Guardada")
		spec = {"titulo": titulo, "formato": "cancion", "resumen": inf.get("resumen", ""), "entrevista": entrevista, "tomas": inf.get("tomas")}
		coste = round(gasto.usd + (time.time() - t0) * CPU_USD_SEG + 0.05 * len((inf.get("tomas") or {}).get("tomas", [])), 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está lista")
		print(f"[trabajador] cancion lista {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(gasto.usd, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_video(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Vídeo narrado (30 nov): guion con crítica, imágenes (Qwen-Image) animadas con Wan 2.2, voz Qwen3-TTS que el bot
	oyente comprueba, música de fondo (ACE-Step), subtítulos, -14 LUFS y miniatura. Vertical u horizontal."""
	from arte.runpod import cliente as hacer_cliente
	from video import estudio_video as ev
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	donde = " ".join(entrevista.values()).lower()
	formato = "horizontal" if "horizontal" in donde or "youtube (" in donde else ("vertical" if "vertical" in donde else None)
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_video_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = voz = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		ep_voz = os.environ.get("RUNPOD_VOZ_ENDPOINT", "")
		if not ep_voz:
			raise RuntimeError("Falta el endpoint de voces (RUNPOD_VOZ_ENDPOINT)")
		voz = hacer_cliente(f"runpod://{ep_voz}")
		for c in (cli, voz):
			if hasattr(c, "timeout"):
				c.timeout = 900.0
		inf = ev.crear(idea, entrevista, tmp / "video", ev.motores_runpod(cli, voz, gasto), gasto, formato,
			avisar=vivo.avisar, preguntar=vivo.preguntar, semilla=abs(hash(job)) % 90000)
		titulo = str(inf["titulo"])[:60]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando tu vídeo...")
		archivos: dict = {"formato": "video", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400],
			"video": sb.subir(f"{destino}/video.mp4", inf["video"]), "miniatura": sb.subir(f"{destino}/miniatura.jpg", inf["miniatura"]),
			"ficha_video": sb.subir(f"{destino}/ficha.json", inf["ficha"]), "guion": sb.subir(f"{destino}/guion.txt", inf["guion"]),
			"subtitulos": sb.subir(f"{destino}/subtitulos.ass", inf["subtitulos"]), "orientacion": inf["formato"], "duracion": inf["duracion"]}
		from PIL import Image
		ico = tmp / "icono.png"
		im = Image.open(inf["miniatura"]).convert("RGB")
		lado = min(im.size)
		im.crop(((im.width - lado) // 2, (im.height - lado) // 2, (im.width + lado) // 2, (im.height + lado) // 2)).resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "video", "resumen": inf.get("resumen", ""), "entrevista": entrevista, "escenas": inf.get("escenas")}
		gpu = float(getattr(cli, "usd", 0.0)) + float(getattr(voz, "usd", 0.0))
		coste = round(gasto.usd + gpu + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
		print(f"[trabajador] video listo {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		gpu = float(getattr(cli, "usd", 0.0) or 0.0) + float(getattr(voz, "usd", 0.0) or 0.0)
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(gasto.usd + gpu, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_libro(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Cuento ilustrado (30 nov): historia con editor, fichas de personaje, ilustraciones coherentes (Qwen-Image-Edit),
	PDF, PDF de imprenta (KDP), EPUB, portada de tienda y, si se pide, audiolibro y vídeo-cuento narrados."""
	from arte.runpod import cliente as hacer_cliente
	from libro import estudio_libro as el
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	con_voz = "sin narración" not in " ".join(entrevista.values()).lower()
	autor = str(entrevista.get("autor", "")).strip()[:60]
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_libro_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = voz = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		ep_voz = os.environ.get("RUNPOD_VOZ_ENDPOINT", "")
		if con_voz and ep_voz:
			voz = hacer_cliente(f"runpod://{ep_voz}")
		for c in (cli, voz):
			if c is not None and hasattr(c, "timeout"):
				c.timeout = 900.0
		motores = el.motores_runpod(cli, voz, gasto)
		if voz is None:
			motores.pop("hablar", None)
		previos = trabajo.get("project_files") or {}
		if detalle.get("ajuste") and trabajo.get("project_id"):
			## Cambios sobre un cuento hecho (7 dic): textos a mano u otra ilustración con IA; se vuelve a narrar y montar.
			if not previos.get("fuente"):
				raise ValueError("Este cuento es de antes de poder cambiarlo por partes: pide un cambio completo")
			trabajo_dir = tmp / "libro" / "trabajo"
			c = el.cargar_fuente(sb.bajar(previos["fuente"], tmp / "fuente.zip"), trabajo_dir)
			c, hecho = el.ajustar(c, trabajo_dir, detalle["ajuste"], motores, gasto, avisar=vivo.avisar, semilla=abs(hash(job)) % 90000)
			if not hecho:
				raise ValueError("No había nada que cambiar")
			cadena.evento("diseno", "ok", " · ".join(hecho)[:200])
			inf = el.montar(c, trabajo_dir, tmp / "libro", motores, vivo.avisar, abs(hash(job)) % 90000, con_voz=voz is not None and bool(previos.get("audio")))
		else:
			inf = el.crear(idea, entrevista, tmp / "libro", motores, gasto, avisar=vivo.avisar,
				semilla=abs(hash(job)) % 90000, con_voz=voz is not None, autor=autor)
		titulo = str(inf["titulo"])[:60]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando tu libro...")
		archivos: dict = {"formato": "libro", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400], "paginas": inf["paginas"],
			"pdf": sb.subir(f"{destino}/cuento.pdf", inf["pdf"]), "pdf_imprenta": sb.subir(f"{destino}/cuento_imprenta.pdf", inf["pdf_imprenta"]),
			"cubierta_imprenta": sb.subir(f"{destino}/cubierta_imprenta.pdf", inf["cubierta_imprenta"]),
			"epub": sb.subir(f"{destino}/cuento.epub", inf["epub"]), "portada": sb.subir(f"{destino}/portada.jpg", inf["portada"]),
			"ficha_libro": sb.subir(f"{destino}/ficha.json", inf["ficha"]), "texto": sb.subir(f"{destino}/texto.txt", inf["texto"]),
			"fuente": sb.subir(f"{destino}/fuente.zip", inf["fuente"]), "cuento_json": sb.subir(f"{destino}/cuento.json", inf["cuento"])}
		if inf.get("audio"):
			archivos["audio"] = sb.subir(f"{destino}/audiolibro.mp3", inf["audio"])
		if inf.get("video"):
			archivos["video"] = sb.subir(f"{destino}/video_cuento.mp4", inf["video"])
		from PIL import Image
		## Ilustraciones en JPEG (para el piloto de marketing: carrusel y clips).
		ilus = []
		for k, f in enumerate([tmp / "libro" / "trabajo" / "portada.png"] + sorted((tmp / "libro" / "trabajo").glob("pagina_*.png"))):
			j = tmp / f"ilus_{k:02d}.jpg"
			im = Image.open(f).convert("RGB")
			im.thumbnail((1080, 1080))
			im.save(j, "JPEG", quality=88)
			ilus.append(sb.subir(f"{destino}/ilustraciones/{k:02d}.jpg", j))
		archivos["ilustraciones"] = ilus
		ico = tmp / "icono.png"
		Image.open(tmp / "libro" / "trabajo" / "portada.png").convert("RGB").resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "libro", "resumen": inf.get("resumen", ""), "entrevista": entrevista, "ilustraciones": inf.get("ilustraciones")}
		gpu = float(getattr(cli, "usd", 0.0)) + float(getattr(voz, "usd", 0.0) if voz else 0.0)
		coste = round(gasto.usd + gpu + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
		print(f"[trabajador] libro listo {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		gpu = float(getattr(cli, "usd", 0.0) or 0.0) + float(getattr(voz, "usd", 0.0) or 0.0)
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(gasto.usd + gpu, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_pc(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Versión de PC de un juego (1 dic): preajustes de escritorio (pc/preparar_pc.py) y exportación con Godot a
	Windows, Linux y navegador; tres .zip listos para itch.io o para pasar a quien sea."""
	from pc import preparar_pc
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	t0 = time.time()

	def avisar(ev: dict) -> None:
		sb.rpc("job_progress", p_job=job, p_event={k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t")})

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_pc_"))
	try:
		proyecto = _abrir_proyecto(sb, trabajo, tmp)
		try:
			diseno = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
		except (OSError, ValueError):
			diseno = {}
		titulo = str(diseno.get("titulo") or "Juego")[:60]
		nombre = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", titulo.lower()).encode("ascii", "ignore").decode()).strip("-") or "juego"
		cadena.evento("pc", "inicio", "Preparando la versión de ordenador (ventana, ratón y texturas de escritorio)...")
		hechos = preparar_pc.preparar(proyecto, titulo)
		cadena.godot(proyecto, "--import", timeout=900)
		salida = tmp / "pc"
		destinos = {"windows": ("Windows Desktop", f"{nombre}.exe", "Windows"), "linux": ("Linux", f"{nombre}.x86_64", "Linux"),
			"web": ("Web", "index.html", "el navegador")}
		zips: dict[str, Path] = {}
		for clave, (preset, archivo, legible) in destinos.items():
			cadena.evento("pc", "inicio", f"Exportando para {legible}...")
			carpeta = salida / clave
			carpeta.mkdir(parents=True, exist_ok=True)
			r = cadena.godot(proyecto, "--export-release", preset, str(carpeta / archivo), timeout=900)
			if not (carpeta / archivo).exists() or (carpeta / archivo).stat().st_size < 1000:
				raise RuntimeError(f"No salió la versión de {legible}: {(r.stderr or r.stdout or '')[-300:]}")
			if clave == "linux":
				(carpeta / archivo).chmod(0o755)
			z = tmp / f"{nombre}-{clave}.zip"
			with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
				for f in sorted(carpeta.rglob("*")):
					if f.is_file():
						info = zipfile.ZipInfo.from_file(f, f.relative_to(carpeta).as_posix())
						info.compress_type = zipfile.ZIP_DEFLATED
						zf.writestr(info, f.read_bytes())
			zips[clave] = z
			cadena.evento("pc", "ok", f"{legible}: {z.stat().st_size / 1e6:.0f} MB")
		version = int(trabajo.get("project_version") or 1)
		carpeta_sb = f"{usuario}/{trabajo['project_id']}/v{version}/pc"
		cadena.evento("subida", "inicio", "Guardando las versiones de PC...")
		archivos = {k: sb.subir(f"{carpeta_sb}/{z.name}", z) for k, z in zips.items()}
		archivos["mb"] = {k: round(z.stat().st_size / 1e6, 1) for k, z in zips.items()}
		archivos["version"] = version
		archivos["preparado"] = hechos
		cadena.evento("subida", "ok", "Guardadas")
		sb.rpc("complete_pc_job", p_job=job, p_cost_usd=round((time.time() - t0) * CPU_USD_SEG, 4), p_files=archivos)
		print(f"[trabajador] pc listo {job}: {archivos['mb']}", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round((time.time() - t0) * CPU_USD_SEG, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_comic(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Cómic (1 dic): guion con editor, viñetas desde la ficha del personaje (FLUX.2 klein), rotulado propio, PDF, CBZ,
	EPUB de diseño fijo, portada y, con 20 páginas o más, PDF de imprenta."""
	from arte.runpod import cliente as hacer_cliente
	from comic import estudio_comic as ec
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	autor = str(entrevista.get("autor", "")).strip()[:60]
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_comic_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		previos = trabajo.get("project_files") or {}
		if detalle.get("ajuste") and trabajo.get("project_id"):
			## Cambios sobre un cómic hecho (7 dic): textos a mano (sin IA) u otra viñeta con IA; sale como versión nueva.
			if not previos.get("fuente"):
				raise ValueError("Este cómic es de antes de poder cambiarlo por partes: pide un cambio completo")
			trabajo_dir = tmp / "comic" / "trabajo"
			c = ec.cargar_fuente(sb.bajar(previos["fuente"], tmp / "fuente.zip"), trabajo_dir)
			c, hecho = ec.ajustar(c, trabajo_dir, detalle["ajuste"], ec.motores_runpod(cli, gasto), gasto, avisar=vivo.avisar,
				semilla=abs(hash(job)) % 90000)
			if not hecho:
				raise ValueError("No había nada que cambiar")
			cadena.evento("diseno", "ok", " · ".join(hecho)[:200])
			inf = ec.montar(c, trabajo_dir, tmp / "comic", vivo.avisar)
		else:
			inf = ec.crear(idea, entrevista, tmp / "comic", ec.motores_runpod(cli, gasto), gasto,
				avisar=vivo.avisar, semilla=abs(hash(job)) % 90000, autor=autor)
		titulo = str(inf["titulo"])[:60]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando tu cómic...")
		archivos: dict = {"formato": "comic", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400],
			"paginas": inf["paginas"], "vinetas": inf["vinetas"],
			"pdf": sb.subir(f"{destino}/comic.pdf", inf["pdf"]), "cbz": sb.subir(f"{destino}/comic.cbz", inf["cbz"]),
			"epub": sb.subir(f"{destino}/comic.epub", inf["epub"]), "portada": sb.subir(f"{destino}/portada.jpg", inf["portada"]),
			"ficha_libro": sb.subir(f"{destino}/ficha.json", inf["ficha"]),
			"fuente": sb.subir(f"{destino}/fuente.zip", inf["fuente"]), "guion_comic": sb.subir(f"{destino}/guion.json", inf["guion"])}
		if inf.get("pdf_imprenta"):
			archivos["pdf_imprenta"] = sb.subir(f"{destino}/comic_imprenta.pdf", inf["pdf_imprenta"])
		## Páginas pequeñas (para leer en la app y para el piloto de marketing).
		from PIL import Image
		pags = []
		for k, f in enumerate(inf["paginas_img"]):
			j = tmp / f"pag_{k:02d}.jpg"
			im = Image.open(f).convert("RGB")
			im.thumbnail((1080, 1670))
			im.save(j, "JPEG", quality=86)
			pags.append(sb.subir(f"{destino}/paginas/{k + 1:02d}.jpg", j))
		archivos["paginas_img"] = pags
		ico = tmp / "icono.png"
		im = Image.open(inf["portada"]).convert("RGB")
		im.crop((0, 0, im.width, im.width)).resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "comic", "resumen": inf.get("resumen", ""), "entrevista": entrevista, "imagenes": inf.get("imagenes")}
		coste = round(gasto.usd + float(getattr(cli, "usd", 0.0)) + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
		print(f"[trabajador] comic listo {job}: {titulo} ({coste} $)", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__),
				p_cost_usd=round(gasto.usd + float(getattr(cli, "usd", 0.0) or 0.0), 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_videoclip(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Videoclip de una canción ya hecha (5 dic): vuelve a oír la canción (Whisper, para los tiempos de cada frase), la IA
	planea los planos por sección, se pintan y animan en RunPod y se montan cortando al empezar cada frase."""
	from arte.runpod import cliente as hacer_cliente
	from cancion import estudio_cancion as ec
	from cancion import videoclip as vc
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	d = trabajo.get("detail") or {}
	f = trabajo.get("project_files") or {}
	formato = "vertical" if d.get("formato") == "vertical" else "horizontal"
	t0 = time.time()
	gasto = llm.Gasto()

	def avisar(ev: dict) -> None:
		sb.rpc("job_progress", p_job=job, p_event={k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t")})

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_videoclip_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	try:
		cadena.evento("preparar", "inicio", "Escucho tu canción para saber cuándo empieza cada frase")
		audio = sb.bajar(f["audio"], tmp / "cancion.mp3")
		ficha: dict = {}
		if f.get("ficha_musica"):
			try:
				ficha = json.loads(sb.bajar(f["ficha_musica"], tmp / "ficha.json").read_text(encoding="utf-8"))
			except (RuntimeError, ValueError, OSError):
				ficha = {}
		letra = str(ficha.get("letra") or "")
		if not letra and f.get("letra"):
			letra = sb.bajar(f["letra"], tmp / "letra.txt").read_text(encoding="utf-8").split("\n", 2)[-1]
		c = {"titulo": str(ficha.get("titulo") or f.get("titulo") or "Mi canción"), "letra": letra, "etiquetas": str(ficha.get("estilo") or "")}
		oido = ec.transcribir(audio, str(ficha.get("idioma") or "es"))
		lineas = ec.lineas_con_tiempos(letra, oido["palabras"])
		if len(lineas) < 4:
			raise vc.ClipError("No he podido seguir la letra de la canción")
		cadena.evento("diseno", "inicio", "Pienso el videoclip: concepto, estilo y planos")
		plan = vc.planear(c, {}, gasto)
		resumen_plan = lambda q: f"Concepto: {q.get('concepto', '')}\nEstilo: {q.get('estilo', '')}\n\n" + "\n".join(  # noqa: E731
			f"[{t}] {str(x).replace('PROTA', 'protagonista')[:240]}" for t, xs in (q.get("planos") or {}).items() for x in xs)
		cambios = vivo.preguntar(resumen_plan(plan))
		if cambios:
			cadena.evento("diseno", "inicio", "Rehago el videoclip con tus cambios")
			plan = vc.planear(c, {"Cambios que pide el cliente (obligatorio aplicarlos)": cambios}, gasto)
		vivo.avisar("diseno", "ok", f"Concepto: {plan.get('concepto', '')}"[:200], texto=resumen_plan(plan), titulo_texto="Ver el plan")
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		total = ec._duracion(audio)
		inf = vc.crear(c, lineas, audio, total, tmp / "clip", vc.motores_runpod(cli), plan, formato, d.get("letra") is not False,
			avisar=vivo.avisar, semilla=abs(hash(job)) % 90000)
		cadena.evento("subida", "inicio", "Guardando el videoclip...")
		destino = f"{usuario}/{trabajo.get('project_id')}/videoclip_{job[:8]}"
		archivos = {"video": sb.subir(f"{destino}/videoclip.mp4", inf["video"]), "formato": formato, "planos": inf["planos"],
			"cortes": inf["cortes"], "letra": d.get("letra") is not False, "concepto": str(plan.get("concepto", ""))[:300]}
		coste = round(gasto.usd + (time.time() - t0) * CPU_USD_SEG + 0.08 * inf["planos"], 4)
		sb.rpc("complete_videoclip_job", p_job=job, p_cost_usd=coste, p_files=archivos)
		cadena.evento("fin", "ok", "Videoclip listo")
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(gasto.usd, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def _cerrar_fallo(sb: Supabase, job: str, e: Exception, usd: float) -> None:
	traceback.print_exc()
	try:
		sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round(usd, 4), p_refund=True)
	except Exception as e2:  # noqa: BLE001
		print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)


def _fuente_obra(sb: "Supabase", trabajo: dict, trabajo_dir: Path, tmp: Path, eo) -> tuple[dict, list[str]]:
	"""Plan, textos e imágenes de un libro ya entregado. Los de antes del 7 dic no guardaban la fuente: se rehace del
	texto completo, con los títulos de los capítulos que la fábrica enseñó en vivo, y la portada de su miniatura."""
	from PIL import Image
	f = trabajo.get("project_files") or {}
	if f.get("fuente"):
		return eo.cargar_fuente(sb.bajar(f["fuente"], tmp / "fuente.zip"), trabajo_dir)
	if not f.get("texto"):
		raise ValueError("Este libro no se puede cambiar: falta su texto")
	texto = sb.bajar(f["texto"], tmp / "texto.txt").read_text(encoding="utf-8")
	ficha = json.loads(sb.bajar(f["ficha_libro"], tmp / "ficha.json").read_text(encoding="utf-8")) if f.get("ficha_libro") else {}
	base = "/".join(str(f.get("pdf") or f["texto"]).split("/")[:2])
	titulos: list[str] = []
	portada = None
	for o in sb.listar(f"{base}/vivo/"):
		nombre = str(o.get("name") or "")
		if nombre.endswith(".jpg") and portada is None:
			portada = sb.bajar(f"{base}/vivo/{nombre}", tmp / "portada_vivo.jpg")
		if not nombre.endswith(".txt"):
			continue
		t = sb.bajar(f"{base}/vivo/{nombre}", tmp / f"vivo_{nombre}").read_text(encoding="utf-8")
		primera = t.split("\n", 1)[0].strip()
		if primera and len(t) > 400 and f"\n{primera}\n" in texto and primera not in titulos:
			titulos.append(primera)
	titulos.sort(key=lambda x: texto.find(f"\n{x}\n"))
	if not titulos:
		raise ValueError("Este libro no se puede cambiar: no encuentro sus capítulos")
	p, textos = eo.fuente_de_texto(texto, titulos, ficha)
	trabajo_dir.mkdir(parents=True, exist_ok=True)
	img = Image.open(portada) if portada else Image.open(sb.bajar(f["icono"], tmp / "icono.png"))
	img.convert("RGB").resize((eo.el.LADO, eo.el.LADO), Image.LANCZOS).save(trabajo_dir / "portada.png")
	return p, textos


def atender_obra(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Libro de cualquier tipo (5 dic): novela, relato, poesía, guía, recetas, memorias... plan con editor, capítulo a
	capítulo, portada (y una ilustración por capítulo si conviene), PDF 6 x 9" con índice, cubierta de imprenta y EPUB."""
	from arte.runpod import cliente as hacer_cliente
	from libro import estudio_obra as eo
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	autor = str(entrevista.get("autor", "")).strip()[:60]
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_obra_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		from video import estudio_video as ev
		dibujar = ev.motores_runpod(cli, None, gasto)["dibujar"]
		if detalle.get("ajuste") and trabajo.get("project_id"):
			## Cambios sobre un libro hecho (7 dic): a mano (sin IA) o una parte con IA; sale como versión nueva.
			trabajo_dir = tmp / "obra" / "trabajo"
			p, textos = _fuente_obra(sb, trabajo, trabajo_dir, tmp, eo)
			p, textos, hecho = eo.ajustar(p, textos, trabajo_dir, detalle["ajuste"], {"dibujar": dibujar}, gasto, avisar=vivo.avisar,
				semilla=abs(hash(job)) % 90000)
			if not hecho:
				raise ValueError("No había nada que cambiar")
			cadena.evento("diseno", "ok", " · ".join(hecho)[:200])
			inf = eo.montar(p, textos, trabajo_dir, tmp / "obra", vivo.avisar)
		else:
			inf = None
		if inf is None:
			inf = eo.crear(idea, entrevista, tmp / "obra", {"dibujar": dibujar}, gasto, avisar=vivo.avisar, preguntar=vivo.preguntar,
				semilla=abs(hash(job)) % 90000, autor=autor)
		titulo = str(inf["titulo"])[:70]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando tu libro...")
		archivos: dict = {"formato": "obra", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400],
			"paginas": inf["paginas"], "palabras": inf["palabras"], "tipo_libro": str(inf.get("tipo", ""))[:40],
			"pdf": sb.subir(f"{destino}/libro.pdf", inf["pdf"]), "pdf_imprenta": sb.subir(f"{destino}/libro.pdf", inf["pdf_imprenta"]),
			"cubierta_imprenta": sb.subir(f"{destino}/cubierta_imprenta.pdf", inf["cubierta_imprenta"]),
			"epub": sb.subir(f"{destino}/libro.epub", inf["epub"]), "portada": sb.subir(f"{destino}/portada.jpg", inf["portada"]),
			"ficha_libro": sb.subir(f"{destino}/ficha.json", inf["ficha"]), "texto": sb.subir(f"{destino}/texto.txt", inf["texto"]),
			"fuente": sb.subir(f"{destino}/fuente.zip", inf["fuente"]), "capitulos_libro": sb.subir(f"{destino}/capitulos.json", inf["capitulos"])}
		from PIL import Image
		ico = tmp / "icono.png"
		Image.open(tmp / "obra" / "trabajo" / "portada.png").convert("RGB").resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		archivos["ilustraciones"] = [archivos["portada"]]
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "obra", "resumen": inf.get("resumen", ""), "entrevista": entrevista}
		coste = round(gasto.usd + float(getattr(cli, "usd", 0.0)) + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
	except Exception as e:  # noqa: BLE001
		_cerrar_fallo(sb, job, e, gasto.usd)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_arte(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Arte (5 dic): láminas, pósters, portadas, logos... 4 variantes puntuadas por un crítico con ojos, la mejor ampliada
	para imprimir (PNG y PDF del tamaño del papel) y, en logos y pegatinas, con el fondo transparente."""
	from arte.runpod import cliente as hacer_cliente
	from lamina import estudio_arte as ea
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	papel = next((x for x in ("50x70", "A4", "A3") if x.lower() in str(entrevista.get("papel", "")).lower().replace(" ", "")), "A3")
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_arte_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		## Posts y carruseles, y kit de marca (7 dic): la misma cola y los mismos pinceles que el arte.
		pieza = str(entrevista.get("pieza") or detalle.get("pieza") or "")
		if pieza == "carrusel":
			from lamina import estudio_carrusel
			inf = estudio_carrusel.crear(idea, entrevista, tmp / "arte", ea.motores_runpod(cli, gasto), gasto,
				avisar=vivo.avisar, semilla=abs(hash(job)) % 90000)
		elif pieza == "marca":
			from lamina import estudio_marca
			inf = estudio_marca.crear(idea, entrevista, tmp / "arte", ea.motores_runpod(cli, gasto), gasto,
				avisar=vivo.avisar, semilla=abs(hash(job)) % 90000)
		else:
			inf = ea.crear(idea, entrevista, tmp / "arte", ea.motores_runpod(cli, gasto), gasto,
				avisar=vivo.avisar, semilla=abs(hash(job)) % 90000, papel=papel)
		titulo = str(inf["titulo"])[:60]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando...")
		archivos: dict = {"formato": "arte", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:200], "papel": papel,
			"variantes": [sb.subir(f"{destino}/variante_{k + 1}.png", r) for k, r in enumerate(inf["variantes"])],
			"ficha_arte": sb.subir(f"{destino}/ficha.json", inf["ficha"])}
		for k in ("impresion", "pdf", "transparente", "sobre_blanco", "texto_post", "tarjeta_frente", "tarjeta_dorso", "hoja_marca", "marca"):
			if inf.get(k):
				archivos[k] = sb.subir(f"{destino}/{Path(inf[k]).name}", inf[k])
		if pieza:
			archivos["pieza"] = pieza
		if inf.get("pack"):
			archivos["pack"] = {k: sb.subir(f"{destino}/pack/{Path(r).name}", r) for k, r in inf["pack"].items()}
		from PIL import Image
		ico = tmp / "icono.png"
		Image.open(inf["variantes"][0]).convert("RGB").resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		archivos["portada"] = archivos.get("hoja_marca") or archivos["variantes"][0]
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "arte", "resumen": inf.get("resumen", ""), "entrevista": entrevista}
		if inf.get("datos_marca"):
			## La marca queda guardada para que el resto de creaciones puedan salir con ella («Usar mi marca»).
			try:
				sb.rpc("guardar_marca", p_user=usuario, p_project=trabajo.get("project_id") or job, p_marca=inf["datos_marca"],
					p_logo=archivos.get("transparente") or archivos["variantes"][0])
			except Exception as e:  # noqa: BLE001 - la marca es un extra: si no se guarda, el kit se entrega igual
				print(f"[trabajador] marca no guardada: {str(e)[:160]}", flush=True)
		coste = round(gasto.usd + float(getattr(cli, "usd", 0.0)) + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está lista")
	except Exception as e:  # noqa: BLE001
		_cerrar_fallo(sb, job, e, gasto.usd)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_podcast(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Pódcast (5 dic): guion de dos presentadores con productor crítico, voces diseñadas y clonadas (no cambian de una
	frase a otra), sintonía, MP3 a -16 LUFS, portada 3000 px, vídeo para YouTube, transcripción y notas con capítulos."""
	from arte.runpod import cliente as hacer_cliente
	from podcast import estudio_podcast as ep
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	detalle = trabajo.get("detail") or {}
	entrevista = {k: str(v)[:300] for k, v in (detalle.get("entrevista") or {}).items() if isinstance(v, str)}
	entrevista = _con_cambio(trabajo, entrevista)
	idea = str(trabajo.get("idea") or detalle.get("idea") or "")[:1500]
	t0 = time.time()
	gasto = llm.Gasto()
	avisar = oyente_progreso(sb, job, CAMPOS_VIVO)
	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_podcast_"))
	vivo = EnVivo(sb, usuario, job, tmp)
	cli = None
	try:
		cli = hacer_cliente(_comfy(opciones))
		if hasattr(cli, "timeout"):
			cli.timeout = 900.0
		ep_voz = os.environ.get("RUNPOD_VOZ_ENDPOINT", "")
		if not ep_voz:
			raise RuntimeError("Falta el endpoint de voces (RUNPOD_VOZ_ENDPOINT)")
		cli_voz = hacer_cliente(f"runpod://{ep_voz}")
		if hasattr(cli_voz, "timeout"):
			cli_voz.timeout = 900.0
		inf = ep.crear(idea, entrevista, tmp / "podcast", ep.motores_runpod(cli, cli_voz, gasto), gasto,
			avisar=vivo.avisar, preguntar=vivo.preguntar, semilla=abs(hash(job)) % 90000)
		titulo = str(inf["titulo"])[:70]
		destino = _destino(trabajo)
		cadena.evento("subida", "inicio", "Guardando el episodio...")
		archivos: dict = {"formato": "podcast", "titulo": titulo, "capturas": [], "version": _version(trabajo), "resumen": str(inf.get("resumen", ""))[:400],
			"duracion": round(float(inf["duracion"]), 1), "orientacion": "horizontal", "capitulos": inf.get("capitulos", [])[:12],
			"audio": sb.subir(f"{destino}/episodio.mp3", inf["audio"]), "video": sb.subir(f"{destino}/episodio.mp4", inf["video"]),
			"portada": sb.subir(f"{destino}/portada.jpg", inf["portada"]), "transcripcion": sb.subir(f"{destino}/transcripcion.txt", inf["transcripcion"]),
			"notas": sb.subir(f"{destino}/notas.md", inf["notas"]), "ficha_podcast": sb.subir(f"{destino}/ficha.json", inf["ficha"])}
		from PIL import Image
		ico = tmp / "icono.png"
		Image.open(inf["portada"]).convert("RGB").resize((512, 512)).save(ico)
		archivos["icono"] = sb.subir(f"{destino}/icono.png", ico)
		cadena.evento("subida", "ok", "Guardado")
		spec = {"titulo": titulo, "formato": "podcast", "resumen": inf.get("resumen", ""), "entrevista": entrevista}
		coste = round(gasto.usd + float(getattr(cli, "usd", 0.0)) + (time.time() - t0) * CPU_USD_SEG, 4)
		_completar(sb, trabajo, coste, titulo, spec, archivos)
		cadena.evento("fin", "ok", f"«{titulo}» está listo")
	except Exception as e:  # noqa: BLE001
		_cerrar_fallo(sb, job, e, gasto.usd)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_youtube(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""Sube a YouTube el vídeo de una creación (vídeo narrado, canción con letra o vídeo-cuento), con su título,
	descripción y etiquetas de la ficha y «contenido sintético» declarado."""
	from marketing import youtube
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	d = trabajo.get("detail") or {}
	f = trabajo.get("project_files") or {}
	fmt = str(f.get("formato"))
	privacidad = "publico" if d.get("privacidad") == "publico" else "oculto"

	def avisar(ev: dict) -> None:
		sb.rpc("job_progress", p_job=job, p_event={k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t")})

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_yt_"))
	try:
		refresh = sb.rpc("youtube_token", p_user=usuario)
		if not refresh:
			raise youtube.ErrorYoutube("Tu canal de YouTube no está conectado")
		cadena.evento("youtube", "inicio", "Preparando la subida...")
		clip = (f.get("videoclip") or {}) if fmt == "cancion" else {}
		video = sb.bajar(clip.get("video") or f["video"], tmp / "video.mp4")
		ficha: dict = {}
		clave_ficha = {"video": "ficha_video", "cancion": "ficha_musica", "libro": "ficha_libro", "podcast": "ficha_podcast"}.get(fmt)
		if clave_ficha and f.get(clave_ficha):
			try:
				ficha = json.loads(sb.bajar(f[clave_ficha], tmp / "ficha.json").read_text(encoding="utf-8"))
			except (RuntimeError, ValueError, OSError):
				ficha = {}
		titulo = str(ficha.get("titulo") or f.get("titulo") or d.get("titulo") or "Mi creación")
		if fmt == "cancion":
			titulo = f"{titulo} (videoclip)" if clip.get("video") else f"{titulo} (vídeo con letra)"
		elif fmt == "libro":
			titulo = f"{titulo} - cuento narrado"
		texto = str(ficha.get("descripcion") or ficha.get("sinopsis") or ficha.get("notas") or f.get("resumen") or "")
		if fmt == "podcast" and ficha.get("capitulos"):
			## Capítulos de YouTube: «0:00 Título» en la descripción (el primero tiene que ser 0:00).
			caps = ficha["capitulos"]
			texto += "\n\n" + "\n".join(f"{'0:00' if i == 0 else f'{int(c["ini"]) // 60}:{int(c["ini"]) % 60:02d}'} {c['titulo']}" for i, c in enumerate(caps))
		etiquetas = next(([str(t) for t in x][:12] for x in (ficha.get("hashtags"), ficha.get("palabras_clave")) if isinstance(x, list) and x), [])
		vertical = f.get("orientacion") == "vertical" or clip.get("formato") == "vertical"
		if vertical and float(f.get("duracion") or 999) <= 180:
			titulo = f"{titulo} #Shorts"
		descripcion = (texto + "\n\n" + ("Hecho con IA con Orquestador: imágenes, voz y música generadas con inteligencia artificial."
			if fmt != "libro" else "Cuento ilustrado y narrado con IA con Orquestador.")).strip()
		if fmt == "cancion" and ficha.get("letra"):
			letra = re.sub(r"^\s*\[[^\]]*\]\s*$", "", str(ficha["letra"]), flags=re.M)
			descripcion += "\n\nLetra:\n" + re.sub(r"\n{3,}", "\n\n", letra).strip()
		categoria = {"cancion": "10", "libro": "1", "video": "24", "podcast": "22"}.get(fmt, "24")
		cadena.evento("youtube", "inicio", "Subiendo a tu canal de YouTube...")
		vid = youtube.subir(youtube.acceso(str(refresh)), video, titulo, descripcion, etiquetas, privacidad, categoria,
			str(ficha.get("idioma") or "es"))
		url = f"https://youtube.com/shorts/{vid}" if "#Shorts" in titulo else f"https://youtu.be/{vid}"
		cadena.evento("youtube", "ok", "En tu canal: " + ("público" if privacidad == "publico" else "oculto (solo con el enlace)"))
		sb.rpc("complete_youtube_job", p_job=job, p_cost_usd=0, p_files={"id": vid, "url": url, "privacidad": privacidad, "titulo": titulo[:100]})
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=0, p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def atender_android(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	"""App para Google Play (1 dic): la app publicada en la web, empaquetada como TWA (apps/twa.py) y firmada con la
	llave de subida del usuario (la de sus juegos). Deja el .aab, un .apk para probar y la huella para assetlinks."""
	from apps import twa
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	d = trabajo.get("detail") or {}
	t0 = time.time()

	def avisar(ev: dict) -> None:
		sb.rpc("job_progress", p_job=job, p_event={k: v for k, v in ev.items() if k in ("paso", "estado", "mensaje", "t")})

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_android_"))
	try:
		llave = _llave_usuario(sb, usuario, str(d["estudio"]), tmp)
		url = str(d["url"])
		slug = url.rstrip("/").rsplit("/", 1)[-1]
		paquete = str(d.get("paquete") or twa.paquete_para(str(d["estudio"]), slug))
		version_code = max(1, int(d.get("version_code") or 1))
		r = twa.crear(url, tmp / "twa", paquete, str(d.get("nombre") or "Mi app")[:50], Path(llave["ruta"]), llave["alias"], llave["clave"],
			version_code=version_code, version_nombre=f"1.{version_code - 1}",
			avisar=lambda paso, estado, mensaje: cadena.evento(paso, estado, mensaje))
		carpeta = f"{usuario}/{trabajo['project_id']}/android/v{version_code}"
		cadena.evento("subida", "inicio", "Guardando tu app de Android...")
		archivos = {"aab": sb.subir(f"{carpeta}/{Path(r['aab']).name}", Path(r["aab"])), "apk": sb.subir(f"{carpeta}/{Path(r['apk']).name}", Path(r["apk"])),
			"paquete": paquete, "version_code": version_code, "huella": r["huella"], "host": r["host"], "url": url,
			"huella_play": ((trabajo.get("project_files") or {}).get("android") or {}).get("huella_play")}
		cadena.evento("subida", "ok", "Guardada")
		sb.rpc("complete_android_job", p_job=job, p_cost_usd=round((time.time() - t0) * CPU_USD_SEG, 4), p_files=archivos)
		print(f"[trabajador] android listo {job}: {paquete} v{version_code}", flush=True)
	except Exception as e:  # noqa: BLE001
		traceback.print_exc()
		try:
			sb.rpc("fail_job", p_job=job, p_error=(str(e)[:400] or e.__class__.__name__), p_cost_usd=round((time.time() - t0) * CPU_USD_SEG, 4), p_refund=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


## Tope de GPU por formato (6 dic): el de los juegos (0,50 $) se quedaba corto para un vídeo con escenas animadas y
## lo cortaba a mitad. Lo que se pase de aquí se para igual (nunca sustos), pero cada formato con su medida.
TOPE_GPU_FORMATO = {"video": (1.2, 2.0), "video_largo": (2.4, 3.2), "cancion": (0.6, 1.0), "libro": (0.8, 1.2), "comic": (0.8, 1.2),
	"obra": (0.4, 0.7), "podcast": (0.6, 1.0), "arte": (0.4, 0.7), "videoclip": (1.5, 2.5), "web": (0.3, 0.5), "app": (0.3, 0.5),
	"comic_grapa": (1.2, 1.8), "comic_manga": (1.0, 1.5), "comic_album": (3.0, 4.0), "comic_webtoon": (0.6, 0.9)}


def desglose_gastos(t0: float) -> dict:
	"""Donde se fue el dinero del encargo: texto (por modelo y tarea), GPU (por clase) y CPU de la fabrica."""
	from arte import runpod as _runpod
	total = llm.Gasto()
	llm.TODOS.remove(total)
	vistos: set[int] = set()
	for g in llm.TODOS:
		for c in g.llamadas:
			if id(c) not in vistos:
				vistos.add(id(c))
				total.llamadas.append(c)
	cpu = (time.time() - t0) * CPU_USD_SEG
	gpu = {k: round(v, 4) for k, v in sorted((_runpod.GASTO.get("por") or {}).items(), key=lambda kv: -kv[1])}
	return {"texto_usd": round(total.usd, 4), "gpu_usd": round(sum(gpu.values()), 4), "cpu_usd": round(cpu, 4),
		"minutos": round((time.time() - t0) / 60, 1), "texto": total.desglose(), "gpu": gpu}


def atender(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	llm.CRITICAS.clear()
	llm.CORTES.clear()
	llm.TODOS.clear()
	llm.SIN_SALDO["ahora"] = False
	llm.VIVO["oir"] = None
	## Lo pagado marca lo que se puede gastar en texto (llm.TOPE). La tuerca vale como mucho ~0,0083 $ (Pro anual).
	tuercas = (trabajo.get("detail") or {}).get("tuercas")
	if isinstance(tuercas, (int, float)) and tuercas > 0:
		ingreso = tuercas * USD_POR_TUERCA
		llm.TOPE.update(blando=round(ingreso * 0.40, 3), duro=round(ingreso * 0.55, 3))
	else:
		llm.TOPE.update(blando=None, duro=None)
	t0 = time.time()
	try:
		return _atender_con_topes(sb, trabajo, opciones)
	finally:
		llm.VIVO["oir"] = None
		llm.TOPE.update(blando=None, duro=None)
		if llm.SIN_SALDO["ahora"]:
			## Sin saldo en Anthropic: se pausa la fábrica para que lo que llegue espere en cola en vez de fallar.
			try:
				sb.rpc("pausar_fabrica", p_pausa=True, p_motivo="Sin saldo en Anthropic: recarga en console.anthropic.com/settings/billing y reanuda")
			except Exception as e:  # noqa: BLE001
				print(f"[trabajador] no se pudo pausar la fabrica: {e}", flush=True)
		try:
			sb.rpc("anotar_gastos", p_job=trabajo["job_id"], p_gastos=desglose_gastos(t0))
		except Exception as e:  # el desglose es para mirar; nunca tumba un encargo
			print(f"[trabajador] desglose de gastos no guardado: {str(e)[:160]}", flush=True)


USD_POR_TUERCA = float(os.environ.get("ORQ_USD_POR_TUERCA") or "0.0083")


## Formatos que no se pueden terminar sin GPU (imagenes, voces o musica en RunPod).
CON_GPU = {"comic", "podcast", "obra", "arte", "libro", "video", "cancion", "web", "app", "videoclip"}


def gpu_lista(opciones: argparse.Namespace) -> str:
	"""Comprobacion de 1 segundo antes de gastar nada: hay servidor de imagenes y existe. Devuelve el problema o "".
	En las tandas del 6 dic se tiraron ~2,30 $ de IA en encargos que fallaron al llegar al dibujo (sin servidor)."""
	c = _comfy(opciones)
	if not c:
		return "no hay servidor de imagenes configurado (ORQ_COMFY)"
	if not c.startswith("runpod://"):
		return ""
	from arte import runpod as _runpod
	try:
		_runpod.RunPodCliente(c, timeout=30)._pedir("GET", "/health")
	except Exception as e:
		if "HTTP 40" in str(e):  # 401/403/404: clave o endpoint mal. Un corte de red suelto no para nada.
			return f"el servidor de imagenes no responde bien: {str(e)[:120]}"
	return ""


def _atender_con_topes(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	detalle = trabajo.get("detail") or {}
	modo = "videoclip" if trabajo.get("kind") == "creacion_videoclip" else str(detalle.get("modo") or "")
	## Retoques y cambios a mano no dibujan: no hace falta el servidor de imágenes.
	sin_gpu = bool(detalle.get("retoque")) or (isinstance(detalle.get("ajuste"), dict) and not any(
		(detalle["ajuste"].get(k) or {}).get("instruccion") for k in ("portada", "imagen", "ilustracion")))
	if modo in CON_GPU and not sin_gpu and not os.environ.get("ORQ_SIN_COMPROBAR_GPU"):
		problema = gpu_lista(opciones)
		if problema:
			print(f"[trabajador] {trabajo['job_id']}: no se empieza, {problema}", flush=True)
			sb.rpc("fail_job", p_job=trabajo["job_id"], p_error="No se pudo empezar: " + problema, p_cost_usd=0.0, p_refund=True)
			return None
	if modo == "video" and "min" in str((detalle.get("entrevista") or {}).get("duracion", "")).lower():
		modo = "video_largo"
	if modo == "comic":
		## Cómics largos (7 dic): grapa, manga, álbum y webtoon dibujan muchas más viñetas.
		from comic.estudio_comic import modo_de as _modo_comic
		sub = _modo_comic({k: str(v) for k, v in (detalle.get("entrevista") or {}).items()})
		modo = f"comic_{sub}" if sub != "clasico" else modo
	if modo not in TOPE_GPU_FORMATO or os.environ.get("ORQ_TOPE_GPU_DURO"):
		return _atender(sb, trabajo, opciones)
	suave, duro = TOPE_GPU_FORMATO[modo]
	os.environ["ORQ_TOPE_GPU_SUAVE"], os.environ["ORQ_TOPE_GPU_DURO"] = str(suave), str(duro)
	try:
		return _atender(sb, trabajo, opciones)
	finally:
		os.environ.pop("ORQ_TOPE_GPU_SUAVE", None)
		os.environ.pop("ORQ_TOPE_GPU_DURO", None)


def _atender(sb: Supabase, trabajo: dict, opciones: argparse.Namespace) -> None:
	if trabajo.get("kind") == "creacion_android":
		return atender_android(sb, trabajo, opciones)
	if trabajo.get("kind") == "creacion_youtube":
		return atender_youtube(sb, trabajo, opciones)
	if trabajo.get("kind") == "creacion_videoclip":
		return atender_videoclip(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "comic":
		return atender_comic(sb, trabajo, opciones)
	if trabajo.get("kind") == "game_pc":
		return atender_pc(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "podcast":
		return atender_podcast(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "obra":
		return atender_obra(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "arte":
		return atender_arte(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "libro":
		return atender_libro(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "video":
		return atender_video(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "cancion":
		return atender_cancion(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") in ("web", "app", "flujo"):
		return atender_creacion(sb, trabajo, opciones)
	if trabajo.get("kind") == "game" and (trabajo.get("detail") or {}).get("modo") == "libre":
		return atender_libre(sb, trabajo, opciones)
	if trabajo.get("kind") in ("game_change", "game_restore", "game_mod"):
		return atender_cambio(sb, trabajo, opciones)
	if trabajo.get("kind") == "game_marketing":
		return atender_marketing(sb, trabajo, opciones)
	if trabajo.get("kind") == "game_publish":
		return atender_publicar(sb, trabajo, opciones)
	if trabajo.get("kind") == "game_preview":
		return atender_previa(sb, trabajo, opciones)
	job = trabajo["job_id"]
	usuario = trabajo["user_id"]
	idea = trabajo["idea"]
	canario = bool((trabajo.get("detail") or {}).get("canario"))
	## Modo estudio (mas IA por juego): solo lo pide el servidor (juegos de muestra o detalle «estudio»),
	## nunca el texto que escribe el jugador.
	idea, pide_estudio = cadena.separar_estudio(idea)
	if pide_estudio and ((trabajo.get("detail") or {}).get("semilla") or (trabajo.get("detail") or {}).get("estudio")):
		idea = "[estudio] " + idea
	print(f"[trabajador] trabajo {job}{' (canario)' if canario else ''}: {idea[:80]}", flush=True)
	gasto = llm.Gasto()
	t0 = time.time()
	## Solo lo que Chispa necesita: paso, estado, mensaje y algun numero.
	avisar = oyente_progreso(sb, job, ("paso", "estado", "mensaje", "t", "titulo", "imagenes", "mb", "total_s", "boceto", "nota",
		"gpu_s", "arranque_s", "seg_img", "tope", "arte"))

	cadena.oyentes.append(avisar)
	tmp = Path(tempfile.mkdtemp(prefix="orq_"))
	try:
		args = argparse.Namespace(
			idea=idea, salida=str(tmp), simulado=opciones.simulado, arte_simulado=opciones.arte_simulado,
			comfy=opciones.comfy, crear=opciones.crear, editar=opciones.editar, lado=opciones.lado,
			semilla=int(job.replace("-", "")[:6], 16) % 100000, apk=opciones.apk, capturas=opciones.capturas, web=opciones.web,
			## Canario semanal (prueba automatica): juego pequeno, sin ficha ni clip, para gastar lo minimo.
			ficha=opciones.ficha and not canario, clip=opciones.clip and not canario, ligero=canario, gasto=gasto,
			telemetria_id=job, boceto=lambda pck: sb.subir(f"{usuario}/{job}/boceto/index.pck", pck),
			## Vista previa aprobada: se fabrica con ese diseno (lo puso el servidor, no el jugador).
			diseno=(trabajo.get("detail") or {}).get("diseno") or None,
			cache_arte=CacheArte(sb),
			cruzada=cruzada(sb, usuario, job))
		inf = cadena.fabricar(args)
		proyecto = Path(inf["proyecto"])
		archivos = _subir_version(sb, f"{usuario}/{job}/v1", inf, proyecto, tmp)
		diseno = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
		sb.rpc("complete_game_job", p_job=job, p_cost_usd=max(inf["coste_usd"]["total"], coste_real(gasto, t0)), p_units=inf["imagenes"],
			p_title=inf["titulo"], p_spec=diseno, p_files=archivos)
		borrar_seguro(sb, [f"{usuario}/{job}/boceto/index.pck"] + ([CacheArte.ruta(inf["clave_arte"])] if inf.get("clave_arte") else []))
		print(f"[trabajador] listo {job}: {inf['titulo']} ({inf['total_s']} s, {inf['coste_usd']['total']} $)", flush=True)
	except Exception as e:  # noqa: BLE001 - cualquier fallo se devuelve al usuario
		traceback.print_exc()
		motivo = str(e)[:400] or e.__class__.__name__
		## Un fallo de programa (no de la cadena) lleva donde ocurrio: sin eso no se puede arreglar desde fuera.
		if not isinstance(e, (cadena.ErrorCadena, RuntimeError)):
			ult = traceback.extract_tb(e.__traceback__)[-3:]
			motivo = (motivo + " @ " + " < ".join(f"{Path(f.filename).name}:{f.lineno} {f.name}" for f in reversed(ult)))[:600]
		guardar_diseno_fallido(sb, job, tmp)
		try:
			devuelto = sb.rpc("fail_job", p_job=job, p_error=motivo, p_cost_usd=coste_real(gasto, t0), p_refund=True)
			print(f"[trabajador] fallo {job}; devuelto={devuelto}", flush=True)
		except Exception as e2:  # noqa: BLE001
			print(f"[trabajador] no se pudo cerrar el trabajo {job}: {e2}", flush=True)
	finally:
		cadena.oyentes.remove(avisar)
		shutil.rmtree(tmp, ignore_errors=True)


def mantenimiento(sb: Supabase, aprender: bool) -> None:
	"""Cierra trabajos caducados (devuelve tuercas) y, si toca, recalibra con los jugadores."""
	if aprender:
		## Lo que ha aprendido de los jugadores calibra los juegos nuevos.
		try:
			import aprendizaje
			cal = aprendizaje.actualizar(sb)
			print(f"[trabajador] aprendizaje: {len(cal)} ajustes de dificultad", flush=True)
		except Exception as e:  # noqa: BLE001 - aprender nunca para la fabrica
			print(f"[trabajador] aprendizaje: {e}", flush=True)
	try:
		## Giros: lo que ha aprendido toda la fabrica (que giro falla en que genero).
		import giros
		giros.guardar_servidor(sb.rpc("giros_estadisticas") or {})
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] giros: {e}", flush=True)
	try:
		## Huellas de los juegos de toda la fabrica (para que no salgan copias).
		import originalidad
		originalidad.guardar_servidor(sb.rpc("huellas_recientes") or [])
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] huellas: {e}", flush=True)
	try:
		sb.rpc("lz_revisar")
	except RuntimeError as e:
		print(f"[trabajador] lanzadera: {e}", flush=True)
	try:
		sb.rpc("arena_limpiar")
	except RuntimeError as e:
		print(f"[trabajador] arena: {e}", flush=True)
	try:
		sb.rpc("nube_limpiar")
	except RuntimeError as e:
		print(f"[trabajador] nube: {e}", flush=True)
	try:
		viejos = sb.rpc("limpiar_previas") or []
		borrar_seguro(sb, list(viejos))
		if viejos:
			print(f"[trabajador] {len(viejos)} bocetos de vistas previas viejas borrados", flush=True)
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] bocetos de vistas previas: {e}", flush=True)
	try:
		n = limpiar_cache_arte(sb)
		if n:
			print(f"[trabajador] {n} caches de arte viejas borradas", flush=True)
	except Exception as e:  # noqa: BLE001
		print(f"[trabajador] cache de arte: {e}", flush=True)
	try:
		n = sb.rpc("expire_stuck_jobs")
		if n:
			print(f"[trabajador] {n} trabajos caducados cerrados y devueltos", flush=True)
	except RuntimeError as e:
		print(f"[trabajador] limpieza: {e}", flush=True)


def vaciar_cola(sb: Supabase, opciones: argparse.Namespace, nombre: str, maximo: int = 0, limite_s: float = 0.0) -> int:
	"""Atiende trabajos hasta que la cola queda vacia (o se llega al maximo / al limite de tiempo).
	Lo usan el trabajador propio y la fabrica en RunPod (runpod_handler.py)."""
	inicio = time.time()
	hechos = 0
	while True:
		if maximo and hechos >= maximo:
			break
		if limite_s and time.time() - inicio > limite_s:
			break
		try:
			filas = sb.rpc("claim_game_job", p_worker=nombre) or []
		except RuntimeError as e:
			print(f"[trabajador] cola: {e}", flush=True)
			break
		if not filas:
			break
		## Cada trabajo empieza con su tope de GPU a cero.
		from arte import runpod as _runpod
		_runpod.reiniciar_gasto()
		atender(sb, filas[0], opciones)
		hechos += 1
	return hechos


def preparar_entorno() -> None:
	## Los juegos mandan sus datos anonimos de partida a este mismo Supabase con la clave publica.
	if os.environ.get("SUPABASE_ANON_KEY") and os.environ.get("SUPABASE_URL"):
		os.environ.setdefault("ORQ_TELEMETRIA_URL", os.environ["SUPABASE_URL"])
		os.environ.setdefault("ORQ_TELEMETRIA_CLAVE", os.environ["SUPABASE_ANON_KEY"])


def argumentos() -> argparse.ArgumentParser:
	p = argparse.ArgumentParser(description="Trabajador de la fabrica de Orquestador")
	p.add_argument("--simulado", action="store_true")
	p.add_argument("--arte-simulado", action="store_true")
	p.add_argument("--comfy", default=os.environ.get("ORQ_COMFY", "http://127.0.0.1:8188"),
		help="runpod://<endpoint> (GPU alquilada por segundos) o http://... (ComfyUI propio)")
	p.add_argument("--crear", default=cadena.flujo_arte("crear"))
	p.add_argument("--editar", default=cadena.flujo_arte("editar"))
	## Resolucion de los dibujos: acaban en celdas de 32-64 px, asi que 768 (0,56 MP) basta y la GPU
	## tarda casi la mitad que a 1024. ORQ_LADO para cambiarla sin tocar codigo.
	p.add_argument("--lado", type=int, default=int(os.environ.get("ORQ_LADO") or "768"))
	p.add_argument("--apk", action="store_true")
	p.add_argument("--capturas", action="store_true")
	p.add_argument("--web", action="store_true", help="Sube tambien la version para jugar en la app")
	p.add_argument("--ficha", action="store_true", help="Sube tambien la ficha de Google Play (.zip)")
	p.add_argument("--clip", action="store_true", help="Sube tambien un clip vertical para redes (.mp4, necesita ffmpeg)")
	p.add_argument("--espera", type=float, default=5.0, help="Segundos entre consultas a la cola")
	p.add_argument("--una-vez", action="store_true", help="Atiende como mucho un trabajo y sale")
	return p


def conectar_aprendizaje(sb: "Supabase") -> None:
	"""Lo que aprende una maquina (giros que fallan, huellas de juegos) va al servidor para todas."""
	import giros
	import originalidad
	giros.remoto = lambda genero, giro, ok, problema: sb.rpc("giro_anotar", p_genero=genero, p_giro=giro, p_ok=ok, p_problema=problema)
	originalidad.remoto = lambda genero, h: sb.rpc("huella_anotar", p_genero=genero, p_firma=h)
	## Experimentos: cada juego prueba una variante y la nota de la critica se apunta (experimentos.py).
	import experimentos
	experimentos.remoto_historial = lambda genero: sb.rpc("experimentos_historial", p_genero=genero) or []
	experimentos.remoto_anotar = lambda genero, eleccion, nota, problemas: sb.rpc("experimento_anotar",
		p_genero=genero, p_eleccion=eleccion, p_nota=nota, p_problemas=problemas)


def main(argv: list[str] | None = None) -> int:
	a = argumentos().parse_args(argv)
	url = os.environ.get("SUPABASE_URL", "")
	clave = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
	if not url or not clave:
		print("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY", file=sys.stderr)
		return 2
	sb = Supabase(url, clave)
	## Cada giro que se prueba se apunta en el servidor: aprenden todas las maquinas de lo mismo.
	import giros
	conectar_aprendizaje(sb)
	preparar_entorno()
	nombre = f"{socket.gethostname()}-{os.getpid()}"
	ultima_limpieza = 0.0
	ultimo_aprendizaje = 0.0
	print(f"[trabajador] {nombre} esperando juegos...", flush=True)
	while True:
		if time.time() - ultima_limpieza > 300:
			aprender = time.time() - ultimo_aprendizaje > 6 * 3600
			mantenimiento(sb, aprender)
			ultima_limpieza = time.time()
			if aprender:
				ultimo_aprendizaje = time.time()
		if vaciar_cola(sb, a, nombre, maximo=1 if a.una_vez else 0):
			if a.una_vez:
				return 0
		else:
			if a.una_vez:
				return 0
			time.sleep(a.espera)


if __name__ == "__main__":
	sys.exit(main())
