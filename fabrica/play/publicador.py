"""Del juego fabricado a Google Play en un paso.

	python -m play.publicador <proyecto> --estudio "Daniel Studio" --correo tu@correo.com --modo primer_aab
	python -m play.publicador <proyecto> --estudio "Daniel Studio" --correo tu@correo.com --modo subir --pista alpha

modo primer_aab  Prepara todo para la primera vez: .aab firmado, ficha validada, politica de
                 privacidad y la guia con cada dato y respuesta listos para copiar.
modo subir       Lo sube por la API de Google (cuenta de servicio en ORQ_PLAY_CUENTA, ruta al JSON
                 o el JSON entero): .aab a la pista + textos e imagenes en espanol e ingles.
"""

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
if str(RAIZ) not in sys.path:
	sys.path.insert(0, str(RAIZ))

import cadena  # noqa: E402
import ficha  # noqa: E402
import iconos  # noqa: E402
import recursos  # noqa: E402
import versiones  # noqa: E402
from play import anuncios as anuncios_mod  # noqa: E402
from play import aab, api, cuestionarios, firma, tienda as tienda_mod  # noqa: E402

PISTAS = ("internal", "alpha", "beta", "production")


class ErrorPublicar(Exception):
	pass


def cuenta_servicio() -> dict:
	v = os.environ.get("ORQ_PLAY_CUENTA", "")
	if not v:
		raise ErrorPublicar("Falta ORQ_PLAY_CUENTA (clave JSON de la cuenta de servicio de Orquestador)")
	return json.loads(Path(v).read_text(encoding="utf-8") if not v.lstrip().startswith("{") else v)


def correo_servicio() -> str:
	try:
		return cuenta_servicio()["client_email"]
	except (ErrorPublicar, KeyError, json.JSONDecodeError):
		return "la cuenta de servicio de Orquestador"


def _libre(proyecto: Path) -> bool:
	try:
		return bool(json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8")).get("libre"))
	except (OSError, json.JSONDecodeError):
		return False


def _capturas_libre(proyecto: Path) -> None:
	"""Juego de creacion libre (8 dic): no hay bot de genero; las fotos salen de recorrer todas sus pantallas."""
	fotos = proyecto / "build" / "libre_fotos"
	if fotos.exists() and len(list(fotos.glob("*.png"))) >= 3:
		return
	cadena.evento("capturas", "inicio", "Haciendo capturas para la tienda...")
	pg = (proyecto / "project.godot").read_text(encoding="utf-8")
	res = "1280x720" if "viewport_width=1280" in pg else "720x1280"
	cadena.godot(proyecto, "--resolution", res, "--rendering-driver", "opengl3", "res://qa/libre.tscn", "--", "--modo=recorrer",
		f"--out={fotos}", timeout=300, display=True)
	if len(list(fotos.glob("*.png"))) < 2:
		raise ErrorPublicar("No se pudieron hacer las capturas del juego")


def ficha_libre(proyecto: Path, diseno: dict) -> dict:
	"""La ficha de Google Play de un juego libre con lo que dejo el estudio: capturas con titular, grafico destacado,
	icono y textos en espanol e ingles (mismo formato que ficha.generar para api.publicar)."""
	from PIL import Image
	from play import kit_tienda
	carpeta = proyecto / "fabrica" / "ficha"
	if carpeta.exists():
		shutil.rmtree(carpeta)
	carpeta.mkdir(parents=True)
	titulo = diseno["titulo"]
	f = diseno.get("ficha") or {}
	tienda = {"lema": diseno.get("lema", ""), "titulares": diseno.get("titulares") or []}
	problemas: list[str] = []
	kit = kit_tienda.generar(proyecto, titulo, tienda, carpeta / "_kit")
	for idioma, sub in (("es", "capturas"), ("en", "capturas_en")):
		(carpeta / sub).mkdir()
		for i, c in enumerate(kit["capturas"]):
			Image.open(c).convert("RGB").save(carpeta / sub / f"captura_{i + 1:02d}.png")
	if len(kit["capturas"]) < 2:
		problemas.append("hacen falta al menos 2 capturas")
	if kit["destacada"]:
		Image.open(kit["destacada"]).convert("RGB").resize((1024, 500)).save(carpeta / "destacado_1024x500.png")
	else:
		problemas.append("no se pudo hacer el grafico destacado")
	if (proyecto / "icon.png").exists():
		Image.open(proyecto / "icon.png").convert("RGBA").resize((512, 512)).save(carpeta / "icono_512.png")
	else:
		iconos.guardar_play(proyecto, carpeta / "icono_512.png")
	larga_es = (diseno.get("resumen") or diseno.get("lema") or titulo).strip()
	textos = {"es": {"titulo": titulo[:30], "corta": (diseno.get("lema") or titulo)[:80], "larga": larga_es[:4000]},
		"en": {"titulo": (f.get("titulo_en") or titulo)[:30], "corta": (f.get("lema_en") or diseno.get("lema") or titulo)[:80],
			"larga": (f.get("descripcion_en") or larga_es)[:4000]}}
	(carpeta / "textos.json").write_text(json.dumps(textos, ensure_ascii=False, indent=1), encoding="utf-8")
	shutil.rmtree(carpeta / "_kit", ignore_errors=True)
	return {"problemas": problemas, "carpeta": str(carpeta)}


def asegurar_capturas(proyecto: Path) -> None:
	if _libre(proyecto):
		return _capturas_libre(proyecto)
	out = proyecto / "fabrica" / "capturas"
	if out.exists() and len(list(out.glob("*.png"))) >= 3:
		return
	cadena.evento("capturas", "inicio", "Haciendo capturas para la tienda...")
	cadena.godot(proyecto, "--resolution", "720x1280", "--rendering-driver", "opengl3", "--fixed-fps", "60",
		"res://qa/capturas.tscn", "--", f"--out={out}", timeout=300, display=True)
	if len(list(out.glob("*.png"))) < 2:
		raise ErrorPublicar("No se pudieron hacer las capturas del juego")


def preparar(proyecto: Path, estudio: str, correo: str, llave: dict, codigo_version: int, paquete: str = "",
		anuncios: bool | None = None, telemetria: bool | None = None, url_privacidad: str = "", admob: dict | None = None,
		tienda: dict | None = None) -> dict:
	diseno = json.loads((proyecto / "fabrica" / "diseno.json").read_text(encoding="utf-8"))
	## Compras a medida del creador (moneda propia, packs, VIP...): van en game.json; sin ellas, las del kit.
	## Un juego libre no tiene la tienda del kit cableada en sus pantallas: sin compras hasta que el estudio la monte.
	if not diseno.get("libre"):
		tienda_mod.aplicar(proyecto, None if diseno.get("publico") == "infantil" else tienda)
	else:
		tienda = None
	## Anuncios reales solo con los ids de AdMob del usuario; si no, la version de tienda va sin anuncios.
	## Juego para ninos: anuncios marcados para menores (contenido apto y sin personalizar).
	con_anuncios = anuncios_mod.aplicar(proyecto, admob, para_ninos=diseno.get("publico") == "infantil")
	if anuncios is None:
		anuncios = con_anuncios
	if telemetria is None:
		## Se declara si el juego envia datos anonimos de partida (game.json -> telemetry).
		telemetria = "telemetry" in json.loads((proyecto / "game.json").read_text(encoding="utf-8"))
	paquete = paquete or cuestionarios.paquete_para(estudio, diseno)
	## Retos entre amigos: el enlace del reto lleva a la ficha de la tienda (se guarda para las
	## versiones siguientes, que rehacen game.json).
	cadena.fijar_enlace(proyecto, f"https://play.google.com/store/apps/details?id={paquete}")
	asegurar_capturas(proyecto)
	cadena.evento("ficha", "inicio", "Preparando icono, gráfico destacado, capturas y textos a la medida de Google...")
	f = ficha_libre(proyecto, diseno) if diseno.get("libre") else ficha.generar(proyecto)
	if f["problemas"]:
		raise ErrorPublicar("La ficha no cumple las reglas de la tienda: " + "; ".join(f["problemas"][:4]))
	cadena.evento("ficha", "ok", "Ficha lista y comprobada")
	cadena.evento("aab", "inicio", "Compilando el .aab firmado para Android 16 (API 36)...")
	salida = aab.generar(proyecto, paquete, codigo_version, llave)
	cadena.evento("aab", "ok", "Juego compilado y firmado", mb=round(salida.stat().st_size / 1e6, 1))
	carpeta = proyecto / "fabrica" / "play"
	carpeta.mkdir(parents=True, exist_ok=True)
	(carpeta / "privacidad.html").write_text(cuestionarios.privacidad_html(diseno, correo, anuncios, telemetria), encoding="utf-8")
	(carpeta / "privacidad.json").write_text(cuestionarios.privacidad_json(diseno, correo, anuncios, telemetria), encoding="utf-8")
	g = cuestionarios.guia(diseno, paquete, correo, url_privacidad or "(se rellena al subir la política)", anuncios, telemetria)
	texto = json.dumps(g, ensure_ascii=False).replace("{CUENTA_SERVICIO}", correo_servicio())
	(carpeta / "guia.json").write_text(texto, encoding="utf-8")
	return {"tienda": tienda if tienda and not tienda_mod.validar(tienda) and diseno.get("publico") != "infantil" else None,
		"anuncios": anuncios, "paquete": paquete, "aab": str(salida), "ficha": f["carpeta"], "guia": json.loads(texto),
		"privacidad": str(carpeta / "privacidad.html"), "privacidad_json": str(carpeta / "privacidad.json"), "huella_llave": llave.get("huella_sha256", ""), "version_code": codigo_version}


def subir(prep: dict, pista: str, notas: dict[str, str], correo: str = "") -> dict:
	if pista not in PISTAS:
		raise ErrorPublicar(f"Pista desconocida: {pista}")
	cadena.evento("subida_play", "inicio", "Subiendo a Google Play...")
	r = api.publicar(cuenta_servicio(), prep["paquete"], Path(prep["aab"]), Path(prep["ficha"]), pista, notas, correo,
		aviso=lambda m: cadena.evento("subida_play", "inicio", m), tienda_propia=prep.get("tienda"))
	cadena.evento("subida_play", "ok", "En Google Play" + (" como borrador: envíalo a revisión en Play Console" if r["borrador"] else ""))
	return r


def main() -> int:
	p = argparse.ArgumentParser(description="Publica un juego fabricado en Google Play")
	p.add_argument("proyecto")
	p.add_argument("--estudio", required=True, help="Tu nombre de estudio (va en el nombre del paquete)")
	p.add_argument("--correo", required=True)
	p.add_argument("--modo", choices=["primer_aab", "subir"], default="primer_aab")
	p.add_argument("--pista", default="alpha", choices=PISTAS)
	p.add_argument("--paquete", default="")
	p.add_argument("--llave", help="Almacen .jks de subida (si no, se crea build/upload.jks)")
	p.add_argument("--clave", default="")
	p.add_argument("--version-code", type=int, default=0)
	a = p.parse_args()
	proyecto = Path(a.proyecto)
	llave = ({"ruta": a.llave, "alias": firma.ALIAS, "clave": a.clave, "huella_sha256": firma.huella(Path(a.llave), a.clave)}
		if a.llave else firma.crear(proyecto / "build" / "upload.jks", a.estudio))
	codigo = a.version_code or int(versiones.memoria(proyecto)["version"]) * 100
	try:
		prep = preparar(proyecto, a.estudio, a.correo, llave, codigo, a.paquete)
		print(json.dumps({k: prep[k] for k in ("paquete", "aab", "privacidad", "huella_llave", "version_code")}, indent=1, ensure_ascii=False))
		if a.modo == "subir":
			print(json.dumps(subir(prep, a.pista, {"es": "Nueva versión.", "en": "New version."}, a.correo), indent=1))
	except (ErrorPublicar, aab.ErrorAab, api.ErrorPlay, firma.ErrorFirma) as e:
		print("ERROR:", e)
		return 1
	return 0


if __name__ == "__main__":
	sys.exit(main())
