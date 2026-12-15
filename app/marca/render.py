"""Iconos y pantalla de arranque de la app desde logo.svg (Chromium de Playwright).
Salida: assets/ con lo que espera @capacitor/assets (icon-only, icon-foreground, icon-background,
splash, splash-dark) y la ficha de Play (icono 512 y grafico destacado 1024x500)."""
import asyncio
import base64
import sys
from pathlib import Path

from playwright.async_api import async_playwright

AQUI = Path(__file__).parent
SALIDA = AQUI.parent / "assets"
LOGO = base64.b64encode((AQUI / "logo.svg").read_bytes()).decode()
## 15 dic: el icono es Chispa (render a partir de la mascota, workflow «Arte de la app», que=icono).
CHISPA = base64.b64encode((AQUI / "chispa-icono.png").read_bytes()).decode()
ADAPTATIVO = base64.b64encode((AQUI / "chispa-adaptativo.png").read_bytes()).decode()
FONDO = "#1b1612"
## Big Shoulders Stencil Display (SIL OFL), la misma letra de los titulos de la app.
FUENTE = base64.b64encode((AQUI / "big-shoulders-800.woff2").read_bytes()).decode()
ESTILO = ("<style>@font-face{font-family:Marca;font-weight:800;src:url(data:font/woff2;base64,%s) format('woff2')}</style>" % FUENTE)
REJILLA = ("background-image:linear-gradient(rgba(246,207,122,.06) 2px,transparent 2px),"
	"linear-gradient(90deg,rgba(246,207,122,.06) 2px,transparent 2px);background-size:{t}px {t}px;background-position:center;")


def pagina(w: int, h: int, cuerpo: str, fondo: str = FONDO, rejilla: int = 0) -> str:
	r = REJILLA.format(t=rejilla) if rejilla else ""
	return (f"<html><head>{ESTILO}</head><body style='margin:0;width:{w}px;height:{h}px;overflow:hidden;background:{fondo};{r}"
		f"display:flex;align-items:center;justify-content:center;font-family:Marca,sans-serif;font-weight:800'>{cuerpo}</body></html>")


def logo(px: int) -> str:
	return f"<img src='data:image/svg+xml;base64,{LOGO}' style='width:{px}px;height:{px}px'>"


def chispa(px: int, radio: str = "22%", sombra: bool = True) -> str:
	s = "box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 0 2px rgba(246,207,122,.18);" if sombra else ""
	return f"<img src='data:image/png;base64,{CHISPA}' style='width:{px}px;height:{px}px;border-radius:{radio};{s}'>"


def lleno(w: int, h: int, b64: str) -> str:
	return f"<img src='data:image/png;base64,{b64}' style='width:{w}px;height:{h}px;display:block'>"


TRABAJOS = {
	## Icono clasico: Chispa a sangre (Android lo recorta en circulo o squircle).
	"icon-only.png": (1024, 1024, lambda: pagina(1024, 1024, lleno(1024, 1024, CHISPA))),
	## Adaptativo: Chispa al 70 % sobre su propio fondo ampliado (Android enseña el centro); el primer plano, vacío.
	"icon-foreground.png": (1024, 1024, lambda: pagina(1024, 1024, "", fondo="transparent")),
	"icon-background.png": (1024, 1024, lambda: pagina(1024, 1024, lleno(1024, 1024, ADAPTATIVO))),
	"splash.png": (2732, 2732, lambda: pagina(2732, 2732, chispa(900), rejilla=96)),
	"splash-dark.png": (2732, 2732, lambda: pagina(2732, 2732, chispa(900), fondo="#120f0c", rejilla=96)),
	"play/icono-512.png": (512, 512, lambda: pagina(512, 512, lleno(512, 512, CHISPA))),
	## Gráfico destacado: Chispa se funde con el fondo por la derecha y el nombre al lado.
	"play/grafico-destacado.png": (1024, 500, lambda: pagina(1024, 500,
		f"<div style='position:absolute;left:0;top:0;width:500px;height:500px;background:url(data:image/png;base64,{CHISPA}) center/cover;"
		"-webkit-mask-image:linear-gradient(90deg,#000 62%,transparent 98%);mask-image:linear-gradient(90deg,#000 62%,transparent 98%)'></div>"
		"<div style='position:absolute;left:470px;right:30px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;color:#f4ece0'>"
		"<div style='font-size:104px;letter-spacing:2px;line-height:.95'>ORQUESTADOR</div>"
		"<div style='font:700 29px system-ui,sans-serif;color:#f6cf7a;margin-top:18px;line-height:1.25'>Juegos, apps, webs, música y cómics con IA. Chispa te ayuda.</div></div>",
		fondo="radial-gradient(ellipse at 25% 50%,#3a2410,#1b1612 70%)")),
	## Iconos para la web y el favicon.
	"../public/icono-192.png": (192, 192, lambda: pagina(192, 192, chispa(192, "22%", False), fondo="transparent")),
	"../public/icono-512.png": (512, 512, lambda: pagina(512, 512, chispa(512, "22%", False), fondo="transparent")),
}


async def main() -> int:
	async with async_playwright() as p:
		b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium" if Path("/opt/pw-browsers/chromium").exists() else None)
		for nombre, (w, h, html) in TRABAJOS.items():
			pg = await b.new_page(viewport={"width": w, "height": h})
			await pg.set_content(html())
			await pg.evaluate("document.fonts.ready")
			destino = SALIDA / nombre
			destino.parent.mkdir(parents=True, exist_ok=True)
			await pg.screenshot(path=str(destino), omit_background=nombre == "icon-foreground.png" or nombre.startswith("../public/"))
			await pg.close()
			print(destino.resolve().relative_to(AQUI.parent.resolve()), w, h)
		await b.close()
	return 0


if __name__ == "__main__":
	sys.exit(asyncio.run(main()))
