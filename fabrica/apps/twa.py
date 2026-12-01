"""Android para las apps creadas (1 dic): una TWA (Trusted Web Activity) que abre la app publicada a pantalla completa,
sin barra del navegador, lista para Google Play.

	1 - Proyecto Android con @bubblewrap/core (la herramienta de Google para TWA) a partir del manifiesto de la app.
	2 - Compila con Gradle el .aab (para Play) y el .apk (para probar en el móvil).
	3 - Firma los dos con la llave de subida del usuario (la misma de sus juegos: Play la reconoce).
	4 - Devuelve la huella SHA-256 y la declaración de assetlinks.json: Android solo quita la barra del navegador si la
	    web dice que confía en la app (https://<dominio>/.well-known/assetlinks.json).

	python3 -m apps.twa <url_de_la_app> <carpeta> --paquete com.ejemplo.app --nombre "Mi app" --llave llave.jks --alias subida --clave ...
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

GENERADOR = r"""
const { TwaManifest, TwaGenerator, ConsoleLog } = require(process.env.BUBBLEWRAP || '@bubblewrap/core');
const d = JSON.parse(process.argv[2]);
(async () => {
  const m = TwaManifest.fromWebManifestJson(new URL(d.manifiestoUrl), d.manifiesto);
  Object.assign(m, {
    packageId: d.paquete, name: d.nombre, launcherName: d.nombreCorto, appVersionCode: d.versionCode, appVersionName: d.versionNombre,
    signingKey: { path: d.llave, alias: d.alias }, generatorApp: 'orquestador', fallbackType: 'customtabs', enableNotifications: false,
    startUrl: d.inicio, orientation: d.orientacion || 'portrait', minSdkVersion: 21,
  });
  if (d.icono) { m.iconUrl = d.icono; m.maskableIconUrl = d.iconoMascara || undefined; }
  if (d.color) { m.themeColor = d.color; m.navigationColor = d.color; }
  if (d.fondo) m.backgroundColor = d.fondo;
  const errores = m.validate ? m.validate() : null;
  if (errores) throw new Error('Manifiesto no valido: ' + errores);
  await new TwaGenerator().createTwaProject(d.carpeta, m, new ConsoleLog('twa'));
  require('fs').writeFileSync(d.carpeta + '/twa-manifest.json', JSON.stringify(m.toJson(), null, 2));
})().catch((e) => { console.error('ERROR ' + (e && e.message || e)); process.exit(1); });
"""


class TwaError(Exception):
	pass


def paquete_para(estudio: str, slug: str) -> str:
	"""com.<estudio>.<slug> en minúsculas, solo letras y números (cada parte empieza por letra)."""
	def parte(t: str, defecto: str) -> str:
		t = re.sub(r"[^a-z0-9]", "", t.lower().encode("ascii", "ignore").decode())
		return (t if t and t[0].isalpha() else defecto + t)[:30] or defecto
	return f"com.{parte(estudio, 'orq')}.{parte(slug, 'app')}"


def _manifiesto(url_app: str) -> tuple[str, dict]:
	"""Lee el index.html publicado, busca <link rel="manifest"> y descarga el manifiesto."""
	with urllib.request.urlopen(url_app, timeout=30) as r:
		html = r.read().decode("utf-8", "replace")
	m = re.search(r'<link[^>]+rel=["\']manifest["\'][^>]*>', html, re.I)
	href = re.search(r'href=["\']([^"\']+)["\']', m.group(0)).group(1) if m else "manifest.webmanifest"
	url_m = urllib.parse.urljoin(url_app, href)
	with urllib.request.urlopen(url_m, timeout=30) as r:
		return url_m, json.loads(r.read().decode("utf-8"))


def _correr(cmd: list[str], que: str, cwd: Path | None = None, env: dict | None = None, timeout: int = 1500) -> str:
	r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
	if r.returncode != 0:
		raise TwaError(f"{que}: {(r.stderr or r.stdout)[-600:]}")
	return r.stdout


def huella_sha256(llave: Path, alias: str, clave: str) -> str:
	out = _correr(["keytool", "-list", "-v", "-keystore", str(llave), "-alias", alias, "-storepass", clave], "Leer la llave")
	m = re.search(r"SHA256:\s*([0-9A-F:]{95})", out)
	if not m:
		raise TwaError("No se encontró la huella SHA-256 de la llave")
	return m.group(1)


def assetlinks(paquete: str, *huellas: str) -> list[dict]:
	return [{"relation": ["delegate_permission/common.handle_all_urls"],
		"target": {"namespace": "android_app", "package_name": paquete, "sha256_cert_fingerprints": [h for h in huellas if h]}}]


def _build_tools(sdk: Path) -> Path:
	versiones = sorted((sdk / "build-tools").glob("*"), key=lambda p: [int(x) if x.isdigit() else 0 for x in re.split(r"[.-]", p.name)])
	if not versiones:
		raise TwaError(f"No hay build-tools en {sdk}")
	return versiones[-1]


def crear(url_app: str, carpeta: Path, paquete: str, nombre: str, llave: Path, alias: str, clave: str, version_code: int = 1,
		version_nombre: str = "1.0", icono: str | None = None, color: str | None = None, fondo: str | None = None,
		orientacion: str = "portrait", avisar=lambda paso, estado, mensaje: None) -> dict:
	"""Devuelve {"aab", "apk", "huella", "assetlinks", "paquete", "host"}."""
	sdk = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or "/opt/android")
	if not (sdk / "platforms").exists():
		raise TwaError(f"Falta el SDK de Android en {sdk}")
	url = urllib.parse.urlparse(url_app)
	if url.scheme != "https":
		raise TwaError("La app tiene que estar publicada con https")
	carpeta.mkdir(parents=True, exist_ok=True)
	proyecto = carpeta / "android"
	shutil.rmtree(proyecto, ignore_errors=True)
	proyecto.mkdir()
	avisar("android", "inicio", "Leyendo el manifiesto de tu app...")
	url_m, manifiesto = _manifiesto(url_app)
	datos = {"manifiestoUrl": url_m, "manifiesto": manifiesto, "paquete": paquete, "nombre": nombre[:50],
		"nombreCorto": str(manifiesto.get("short_name") or nombre)[:12], "versionCode": int(version_code), "versionNombre": version_nombre,
		"llave": str(llave), "alias": alias, "inicio": url.path or "/", "orientacion": orientacion, "carpeta": str(proyecto),
		"icono": icono, "color": color, "fondo": fondo}
	avisar("android", "inicio", "Creando el proyecto Android (TWA)...")
	gen = carpeta / "generar.js"
	gen.write_text(GENERADOR, encoding="utf-8")
	_correr(["node", str(gen), json.dumps(datos)], "Crear el proyecto Android", cwd=carpeta, timeout=300)
	avisar("android", "inicio", "Compilando para Android (unos minutos)...")
	env = dict(os.environ, ANDROID_HOME=str(sdk), ANDROID_SDK_ROOT=str(sdk))
	gradlew = proyecto / "gradlew"
	gradlew.chmod(0o755)
	_correr([str(gradlew), "--no-daemon", "-q", "bundleRelease", "assembleRelease"], "Compilar", cwd=proyecto, env=env)
	aab_sin = next(proyecto.rglob("*-release.aab"), None)
	apk_sin = next(proyecto.rglob("*-release-unsigned.apk"), None) or next(proyecto.rglob("*-release.apk"), None)
	if not aab_sin or not apk_sin:
		raise TwaError("Gradle no dejó el .aab o el .apk")
	avisar("android", "inicio", "Firmando con tu llave de subida...")
	aab = carpeta / f"{paquete}.aab"
	shutil.copy(aab_sin, aab)
	_correr(["jarsigner", "-keystore", str(llave), "-storepass", clave, "-sigalg", "SHA256withRSA", "-digestalg", "SHA-256", str(aab), alias],
		"Firmar el .aab")
	bt = _build_tools(sdk)
	alineado = carpeta / "alineado.apk"
	_correr([str(bt / "zipalign"), "-f", "-p", "4", str(apk_sin), str(alineado)], "Alinear el .apk")
	apk = carpeta / f"{paquete}.apk"
	_correr([str(bt / "apksigner"), "sign", "--ks", str(llave), "--ks-key-alias", alias, "--ks-pass", f"pass:{clave}", "--out", str(apk), str(alineado)],
		"Firmar el .apk")
	alineado.unlink(missing_ok=True)
	huella = huella_sha256(llave, alias, clave)
	avisar("android", "ok", f"App Android lista ({aab.stat().st_size / 1e6:.1f} MB)")
	return {"aab": aab, "apk": apk, "huella": huella, "assetlinks": assetlinks(paquete, huella), "paquete": paquete, "host": url.netloc}


def main() -> int:
	p = argparse.ArgumentParser()
	p.add_argument("url")
	p.add_argument("carpeta")
	p.add_argument("--paquete", required=True)
	p.add_argument("--nombre", required=True)
	p.add_argument("--llave", required=True)
	p.add_argument("--alias", default="subida")
	p.add_argument("--clave", required=True)
	a = p.parse_args()
	r = crear(a.url, Path(a.carpeta), a.paquete, a.nombre, Path(a.llave), a.alias, a.clave,
		avisar=lambda paso, estado, mensaje: print(f"[{paso}] {mensaje}", flush=True))
	print(json.dumps({k: str(v) if isinstance(v, Path) else v for k, v in r.items()}, ensure_ascii=False, indent=1))
	return 0


if __name__ == "__main__":
	sys.exit(main())
