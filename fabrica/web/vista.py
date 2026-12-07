"""Vista previa de una web o app hecha por el Estudio, en UN archivo (vista.json) que la app del Orquestador abre en un
marco aislado (iframe con sandbox, sin acceso a nada de la app): cada pagina con sus estilos, scripts e imagenes
dentro, y los enlaces entre paginas avisan al marco para cambiar de pagina.

	python3 vista.py <carpeta_publicar> <vista.json>
"""

import base64
import io
import json
import mimetypes
import re
import sys
from pathlib import Path

LADO_MAX = 1200
TOPE_BYTES = 12 * 1024 * 1024

NAVEGAR = """<script>
(function(){
  var paginas = %s, actual = %s;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || /^(mailto|tel):/i.test(h)) return;
    var limpio = '';
    try { limpio = new URL(h.split('#')[0], 'https://vista.local/' + actual).pathname.slice(1); } catch (x) { return; }
    if (limpio === '' || limpio.slice(-1) === '/') limpio += 'index.html';
    if (/^https?:/i.test(h) && h.indexOf('https://vista.local/') !== 0) limpio = '\u0000';
    if (paginas.indexOf(limpio) >= 0) { e.preventDefault(); parent.postMessage({orqVista: limpio}, '*'); }
    else if (/^https?:/i.test(h)) { e.preventDefault(); parent.postMessage({orqFuera: h}, '*'); }
  }, true);
})();
</script>"""


def _data_uri(f: Path) -> str:
	tipo = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
	datos = f.read_bytes()
	if tipo in ("image/png", "image/jpeg", "image/webp"):
		from PIL import Image
		im = Image.open(io.BytesIO(datos))
		im.thumbnail((LADO_MAX, LADO_MAX))
		b = io.BytesIO()
		im.save(b, "WEBP", quality=80)
		datos, tipo = b.getvalue(), "image/webp"
	return f"data:{tipo};base64,{base64.b64encode(datos).decode()}"


def _local(raiz: Path, base: Path, ruta: str) -> Path | None:
	ruta = ruta.split("#")[0].split("?")[0].strip()
	if not ruta or re.match(r"^(https?:|data:|//|mailto:|tel:)", ruta, re.I):
		return None
	f = (base / ruta).resolve()
	return f if f.is_file() and str(f).startswith(str(raiz.resolve())) else None


def _css(raiz: Path, f: Path, cache: dict) -> str:
	txt = f.read_text(encoding="utf-8", errors="replace")

	def url(m: re.Match) -> str:
		g = _local(raiz, f.parent, m.group(2))
		if not g:
			return m.group(0)
		if g not in cache:
			cache[g] = _data_uri(g)
		return f"url({cache[g]})"
	return re.sub(r"url\((['\"]?)([^)'\"]+)\1\)", url, txt)


def empaquetar(raiz: Path) -> dict:
	paginas = sorted(p.relative_to(raiz).as_posix() for p in raiz.rglob("*.html") if "orq/admin.html" != p.relative_to(raiz).as_posix())
	if (raiz / "orq" / "admin.html").exists():
		paginas.append("orq/admin.html")
	cache: dict = {}
	out: dict = {"inicio": "index.html", "paginas": {}}
	config = raiz / "orq" / "config.json"
	for nombre in paginas:
		f = raiz / nombre
		html = f.read_text(encoding="utf-8", errors="replace")

		def hoja(m: re.Match) -> str:
			g = _local(raiz, f.parent, m.group(1))
			return f"<style>{_css(raiz, g, cache)}</style>" if g else m.group(0)
		html = re.sub(r"<link\b[^>]*\brel=[\"']?stylesheet[\"']?[^>]*\bhref=[\"']([^\"']+)[\"'][^>]*>", hoja, html, flags=re.I)
		html = re.sub(r"<link\b[^>]*\bhref=[\"']([^\"']+)[\"'][^>]*\brel=[\"']?stylesheet[\"']?[^>]*>", hoja, html, flags=re.I)

		def script(m: re.Match) -> str:
			g = _local(raiz, f.parent, m.group(1))
			if not g:
				return m.group(0)
			if g.name == "supabase.js" and g.parent.name == "orq":
				return ""  # la vista previa va en modo local: no hace falta el cliente de la nube
			js = g.read_text(encoding="utf-8", errors="replace").replace("</script", "<\\/script")
			if g.name == "orq.js" and config.exists():
				## En el marco no hay fetch de config.json: se lo damos ya leido.
				cfg = json.loads(config.read_text(encoding="utf-8"))
				cfg.pop("url", None)
				cfg.pop("clave", None)
				js += f"\n;window.Orq && (function(){{var i=Orq.iniciar;Orq.iniciar=function(c){{return i.call(Orq,c||{json.dumps(cfg, ensure_ascii=False)});}};}})();"
			return f"<script>{js}</script>"
		html = re.sub(r"<script\b[^>]*\bsrc=[\"']([^\"']+)[\"'][^>]*>\s*</script>", script, html, flags=re.I)

		def img(m: re.Match) -> str:
			g = _local(raiz, f.parent, m.group(2))
			if not g:
				return m.group(0)
			if g not in cache:
				cache[g] = _data_uri(g)
			## La ruta original, para que el dueno pueda cambiar la foto desde la app (retoques, 7 dic).
			rel = g.resolve().relative_to(raiz.resolve()).as_posix()
			return f"{m.group(1)}{cache[g]}{m.group(3)} data-orq-src=\"{rel}\""
		html = re.sub(r"(<(?:img|source|video|audio)\b[^>]*\bsrc=[\"'])([^\"']+)([\"'])", img, html, flags=re.I)
		nav = NAVEGAR % (json.dumps(paginas), json.dumps(nombre))
		html = html.replace("</body>", nav + "</body>") if "</body>" in html else html + nav
		out["paginas"][nombre] = html
	total = len(json.dumps(out))
	if total > TOPE_BYTES:
		raise ValueError(f"la vista previa ocupa demasiado ({total // 1024 // 1024} MB)")
	return out


def main() -> int:
	if len(sys.argv) < 3:
		print(__doc__)
		return 2
	v = empaquetar(Path(sys.argv[1]))
	Path(sys.argv[2]).write_text(json.dumps(v, ensure_ascii=False), encoding="utf-8")
	print(f"vista: {len(v['paginas'])} paginas")
	return 0


if __name__ == "__main__":
	sys.exit(main())
