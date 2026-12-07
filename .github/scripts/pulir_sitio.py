"""Último repaso a una web o app antes de publicarla (7 dic): lo que hace que se vea bien al compartirla y que Google la
encuentre, y el sello «Hecho con Orquestador» (opcional) que trae visitas a la app.

	python3 pulir_sitio.py <carpeta> <url_base> [--sin-sello]

- Open Graph y Twitter con direcciones absolutas (WhatsApp, Instagram o X no enseñan la imagen si es relativa).
- <link rel="canonical"> en cada página y sitemap.xml + robots.txt del sitio.
- Sello discreto abajo a la izquierda (a la derecha suelen ir los botones de WhatsApp), que no tapa nada (se puede quitar con --sin-sello).
"""
import html
import re
import sys
from pathlib import Path

APP = "https://manolorabote12.github.io/orquestador-web/?ref=sello"
SELLO = ('<a href="{app}" target="_blank" rel="noopener" class="orq-sello" '
	'style="position:fixed;left:10px;bottom:10px;z-index:2147483000;font:600 12px/1 system-ui,sans-serif;'
	'background:rgba(15,42,74,.88);color:#f6cf7a;padding:7px 10px;border-radius:999px;text-decoration:none;'
	'box-shadow:0 2px 8px rgba(0,0,0,.25)">Hecho con Orquestador</a>')


def absoluta(base: str, pagina: str, ruta: str) -> str:
	if re.match(r"^(https?:|data:|//)", ruta):
		return ruta
	from urllib.parse import urljoin
	return urljoin(base + pagina, ruta)


def pulir_pagina(f: Path, raiz: Path, base: str, sello: bool) -> str:
	t = f.read_text(encoding="utf-8", errors="replace")
	rel = f.relative_to(raiz).as_posix()
	url = base + ("" if rel == "index.html" else rel)

	def meta_abs(m: re.Match) -> str:
		return m.group(1) + html.escape(absoluta(base, rel, html.unescape(m.group(2)))) + m.group(3)
	t = re.sub(r'(<meta\b[^>]*\b(?:property|name)=["\'](?:og:image|twitter:image|og:url)["\'][^>]*\bcontent=["\'])([^"\']*)(["\'])', meta_abs, t, flags=re.I)
	t = re.sub(r'(<meta\b[^>]*\bcontent=["\'])([^"\']*)(["\'][^>]*\b(?:property|name)=["\'](?:og:image|twitter:image|og:url)["\'])', meta_abs, t, flags=re.I)
	cabeza = []
	if not re.search(r'rel=["\']canonical["\']', t, re.I):
		cabeza.append(f'<link rel="canonical" href="{html.escape(url)}">')
	if not re.search(r'property=["\']og:url["\']', t, re.I):
		cabeza.append(f'<meta property="og:url" content="{html.escape(url)}">')
	if not re.search(r'name=["\']twitter:card["\']', t, re.I):
		cabeza.append('<meta name="twitter:card" content="summary_large_image">')
	if cabeza and "</head>" in t:
		t = t.replace("</head>", "\n".join(cabeza) + "\n</head>", 1)
	if sello and "orq-sello" not in t and "</body>" in t and not rel.startswith("orq/"):
		t = t.replace("</body>", SELLO.format(app=APP) + "\n</body>", 1)
	f.write_text(t, encoding="utf-8")
	return url


def main() -> int:
	raiz, base = Path(sys.argv[1]), sys.argv[2].rstrip("/") + "/"
	sello = "--sin-sello" not in sys.argv
	urls = [pulir_pagina(f, raiz, base, sello) for f in sorted(raiz.rglob("*.html")) if "/orq/" not in "/" + f.relative_to(raiz).as_posix()]
	(raiz / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
		+ "".join(f"<url><loc>{html.escape(u)}</loc></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
	if not (raiz / "robots.txt").exists():
		(raiz / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {base}sitemap.xml\n", encoding="utf-8")
	print(f"pulido: {len(urls)} páginas" + (" (con sello)" if sello else ""))
	return 0


if __name__ == "__main__":
	sys.exit(main())
