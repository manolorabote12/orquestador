"""Ficha de Google Play de PlayPaga, sacada de la demo (npm run build:demo):

	python3 tienda/capturas.py   -> tienda/capturas/01.png ... 08.png (1080x1920), destacado.png (1024x500), icono-512.png

Recorre la app de verdad (Playwright + Chromium): inicio, juegos, carrera, mapa con premios, horda, ofertas,
cobrar y burbujas. Cada pantalla va enmarcada con un titular en la letra de los juegos (años 30)."""

import base64
import subprocess
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

GANA = Path(__file__).resolve().parents[1]
SALIDA = GANA / "tienda" / "capturas"
FUENTE = base64.b64encode((GANA / "node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2").read_bytes()).decode()
COFRE = base64.b64encode((GANA / "public/arte/cofre/celebrando.webp").read_bytes()).decode()

TITULARES = [
	("Gana jugando", "Monedas por cada minuto de juego, ofertas y encuestas"),
	("100 juegos propios", "Carreras, puzles, cartas, acción… todos en estilo años 30"),
	("Carreras en 3D", "Mejora tu coche en el taller y sube de circuito"),
	("Premios por nivel", "Cada nivel suma monedas; cada 10, un premio gordo"),
	("Partidas rápidas", "5 minutos de acción contra la horda"),
	("Ofertas que pagan más", "Te llevas el 75 %, más extras por tu racha y tu nivel"),
	("Cobra desde 1 €", "Tarjetas regalo, PayPal o banco. 1.000 monedas = 1 €"),
	("Sin pagar nada", "Todo gratis: los anuncios pagan tus monedas"),
]

def marco(png: bytes, titulo: str, sub: str) -> str:
	img = base64.b64encode(png).decode()
	return f"""<html><head><style>
@font-face{{font-family:Cartel;src:url(data:font/woff2;base64,{FUENTE}) format('woff2')}}
body{{margin:0;width:1080px;height:1920px;overflow:hidden;background:#f3e3c3;display:flex;flex-direction:column;align-items:center;position:relative}}
body:before{{content:"";position:absolute;inset:-600px;background:repeating-conic-gradient(from 0deg at 50% 50%,#e2c99a 0 7.5deg,#f3e3c3 7.5deg 15deg);z-index:-1}}
h1{{font:400 112px/1 Cartel,sans-serif;color:#e8b33a;margin:84px 40px 0;text-align:center;-webkit-text-stroke:6px #1d1410;paint-order:stroke fill;text-shadow:6px 8px 0 #1d1410}}
p{{font:800 42px/1.25 system-ui,sans-serif;color:#1d1410;margin:26px 80px 46px;text-align:center}}
.tel{{width:760px;border-radius:52px;overflow:hidden;border:14px solid #1d1410;box-shadow:14px 18px 0 #1d1410;flex:none;background:#fff}}
.tel img{{display:block;width:100%}}
</style></head><body><h1>{titulo}</h1><p>{sub}</p><div class="tel"><img src="data:image/png;base64,{img}"></div></body></html>"""

DESTACADO = f"""<html><head><style>
@font-face{{font-family:Cartel;src:url(data:font/woff2;base64,{FUENTE}) format('woff2')}}
body{{margin:0;width:1024px;height:500px;overflow:hidden;background:#fff4d6;position:relative;display:flex;align-items:center}}
body:before{{content:"";position:absolute;inset:-500px;background:repeating-conic-gradient(from 0deg at 72% 50%,#f7d68c 0 7.5deg,#fff4d6 7.5deg 15deg)}}
.t{{position:relative;margin-left:60px;width:560px}}
h1{{font:400 112px/0.95 Cartel,sans-serif;margin:0;color:#e8b33a;-webkit-text-stroke:7px #1d1410;paint-order:stroke fill;text-shadow:7px 9px 0 #1d1410}}
h1 span{{color:#d9412b}}
p{{font:800 34px/1.2 system-ui,sans-serif;color:#1d1410;margin:18px 0 0}}
img{{position:absolute;right:28px;top:60px;height:380px;filter:drop-shadow(10px 12px 0 rgba(29,20,16,.35))}}
</style></head><body><div class="t"><h1>Play<span>Paga</span></h1><p>Juega, completa ofertas<br>y cobra en euros</p></div><img src="data:image/webp;base64,{COFRE}"></body></html>"""

def main() -> None:
	SALIDA.mkdir(parents=True, exist_ok=True)
	srv = subprocess.Popen(["npx", "vite", "preview", "--outDir", "dist-demo", "--port", "4193"], cwd=GANA, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
	time.sleep(4)
	fotos: list[bytes] = []
	try:
		with sync_playwright() as p:
			b = p.chromium.launch()
			pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="es-ES")
			pg.goto("http://127.0.0.1:4193/"); pg.wait_for_timeout(900)
			pg.evaluate("""() => {
				localStorage.setItem('pp-gemas-prog', JSON.stringify({hasta: 9, estrellas: {1:3,2:3,3:2,4:3,5:3,6:2,7:3,8:3}, martillo: 3, barajar: 2}));
				localStorage.setItem('pp-carrera', JSON.stringify({hasta: 5, estrellas: {1:3,2:3,3:2,4:3}, g: {motor:2,aceleracion:1,agarre:2,nitro:1}, monedas: 1240}));
				localStorage.setItem('pp-burbujas', JSON.stringify({hasta: 6, estrellas: {1:3,2:3,3:2,4:3,5:2}, bomba: 2, arcoiris: 2}));
			}""")
			pg.fill("input[type=email]", "demo@demo.com"); pg.get_by_role("button", name="Empezar a ganar").click(); pg.wait_for_timeout(700)
			pg.fill("input.codigo", "123456"); pg.get_by_role("button", name="Entrar").click(); pg.wait_for_timeout(1800)
			pg.evaluate("() => document.querySelector('.demo, .aviso-demo, [class*=demo]')?.remove()")
			foto = lambda: fotos.append(pg.screenshot())
			foto_arriba = lambda: (pg.evaluate("() => window.scrollTo(0, 0)"), pg.wait_for_timeout(300), foto())
			pestana = lambda n: (pg.locator("nav.pestanas button", has_text=n).click(), pg.wait_for_timeout(1200))
			def juego(nombre: str, espera: int = 1800) -> None:
				pestana("Jugar")
				pg.locator("article.juego", has_text=nombre).get_by_role("button", name="Jugar y ganar").click()
				pg.wait_for_timeout(espera)
			def cerrar() -> None:
				pg.locator(".jugador button").first.click(); pg.wait_for_timeout(700)
			foto()                                              # 1 inicio
			pestana("Jugar")
			# La captura promete juegos: baja hasta la rejilla (sin banner de evento, que caduca)
			pg.evaluate("() => { document.querySelector('.ranking')?.remove(); const j = document.querySelector('article.juego'); window.scrollTo(0, j.getBoundingClientRect().top + scrollY - 58); }")
			pg.wait_for_timeout(1500); foto()                   # 2 juegos
			juego("Carrera Loca"); bb = pg.locator("canvas.lienzo").bounding_box()
			pg.mouse.click(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] - 53); pg.wait_for_timeout(5200)
			pg.mouse.move(bb["x"] + bb["width"] * 0.85, bb["y"] + bb["height"] * 0.6); pg.mouse.down(); pg.wait_for_timeout(700); pg.mouse.up()
			pg.mouse.click(bb["x"] + bb["width"] - 56, bb["y"] + bb["height"] - 146); pg.wait_for_timeout(600)
			foto(); cerrar()                                    # 3 carrera
			juego("Gemas"); foto(); cerrar()                    # 4 mapa con premios
			juego("Horda"); bb = pg.locator("canvas.lienzo").bounding_box()
			pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] * 0.7); pg.mouse.down()
			for i in range(160):
				pg.mouse.move(bb["x"] + bb["width"] / 2 + 40 * __import__("math").cos(i * 0.05), bb["y"] + bb["height"] * 0.7 + 40 * __import__("math").sin(i * 0.05)); pg.wait_for_timeout(50)
				if i % 40 == 39:
					pg.mouse.up(); pg.mouse.click(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] * 0.28 + 48); pg.mouse.down()
			pg.mouse.up(); foto(); cerrar()                     # 5 horda
			pestana("Ofertas"); foto_arriba()                          # 6 ofertas
			pestana("Cobrar"); foto_arriba()                           # 7 cobrar
			juego("Burbujas"); bb = pg.locator("canvas.lienzo").bounding_box()
			pg.mouse.click(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] - 49); pg.wait_for_timeout(1500)
			pg.mouse.move(bb["x"] + bb["width"] * 0.3, bb["y"] + 300); pg.mouse.down(); pg.mouse.move(bb["x"] + bb["width"] * 0.32, bb["y"] + 320, steps=3)
			foto(); pg.mouse.up()                               # 8 burbujas
			marcos = b.new_page(viewport={"width": 1080, "height": 1920})
			for i, (png, (t, s)) in enumerate(zip(fotos, TITULARES), 1):
				marcos.set_content(marco(png, t, s)); marcos.evaluate("document.fonts.ready"); marcos.wait_for_timeout(300)
				marcos.screenshot(path=str(SALIDA / f"{i:02d}.png"))
			d = b.new_page(viewport={"width": 1024, "height": 500})
			d.set_content(DESTACADO); d.evaluate("document.fonts.ready"); d.wait_for_timeout(300)
			d.screenshot(path=str(GANA / "tienda" / "destacado.png"))
			b.close()
	finally:
		srv.terminate()
	from PIL import Image
	Image.open(GANA / "assets" / "icon-only.png").resize((512, 512), Image.LANCZOS).save(GANA / "tienda" / "icono-512.png")
	print(f"{len(fotos)} capturas en {SALIDA}")

if __name__ == "__main__":
	main()
