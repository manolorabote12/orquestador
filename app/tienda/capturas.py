"""Capturas de la ficha de Google Play de Orquestador (1 dic: todos los formatos), sacadas de la demo (npm run build:demo).

	python3 tienda/capturas.py      -> tienda/capturas/01.png ... 08.png (1080x1920, con titular)

Recorre la app de verdad (Playwright + Chromium) con lo que hizo RunPod de verdad en la demo (el vídeo de la panadería,
la canción, el cuento y el cómic de Lía): «¿Qué creamos hoy?», un juego, una app, una web, una canción, un vídeo, un
cómic y el lanzamiento en redes. Cada pantalla va enmarcada con un titular grande en la letra de la marca."""

import base64
import re
import functools
import http.server
import sys
import threading
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
SALIDA = APP / "tienda" / "capturas"
FUENTE = base64.b64encode((APP / "marca" / "big-shoulders-800.woff2").read_bytes()).decode()

TITULARES = {
	"es": [
		("Crea lo que imagines", "Juegos, apps, webs, canciones, vídeos, cuentos y cómics, con IA"),
		("Juegos para móvil y PC", "Descríbelo: la IA lo diseña, lo dibuja y unos bots lo prueban"),
		("Apps con cuentas y datos", "Pruébala al momento. Bots con varias personas la revisan"),
		("Tu web, en internet", "Publicada con su dirección en un minuto"),
		("Canciones con voz", "Letra, música, portada y vídeo con la letra"),
		("Vídeos para redes", "Guion, imágenes con movimiento, voz y subtítulos"),
		("Cuentos y cómics", "Ilustrados, para leer, imprimir y vender en Amazon"),
		("Y te ayuda a lanzarlo", "Plan de 14 días para redes y publicación en Play y YouTube"),
	],
	"en": [
		("Create anything", "Games, apps, websites, songs, videos, storybooks and comics with AI"),
		("Mobile and PC games", "Describe it: AI designs it, draws it and bots test it"),
		("Apps with accounts and data", "Try it right away. Bots with several users check it"),
		("Your website, online", "Published with its own address in a minute"),
		("Songs with vocals", "Lyrics, music, cover art and a lyric video"),
		("Videos for social media", "Script, moving images, voice-over and subtitles"),
		("Storybooks and comics", "Illustrated, to read, print and sell on Amazon"),
		("And it helps you launch", "A 14-day social plan and publishing to Play and YouTube"),
	],
}


class _Callado(http.server.SimpleHTTPRequestHandler):
	def log_message(self, *a):
		pass


def marco(png: bytes, titulo: str, sub: str) -> str:
	img = base64.b64encode(png).decode()
	return f"""<html><head><style>
@font-face{{font-family:Marca;font-weight:800;src:url(data:font/woff2;base64,{FUENTE}) format('woff2')}}
body{{margin:0;width:1080px;height:1920px;overflow:hidden;background:#1b1713;
background-image:radial-gradient(ellipse at 50% 0%,rgba(232,176,75,.16),transparent 60%);display:flex;flex-direction:column;align-items:center}}
h1{{font:800 104px/1 Marca,sans-serif;color:#f4ece0;margin:92px 40px 0;text-align:center;letter-spacing:1px}}
p{{font:700 40px/1.25 system-ui,sans-serif;color:#f6cf7a;margin:22px 70px 50px;text-align:center}}
.tel{{width:760px;border-radius:52px;overflow:hidden;border:14px solid #0c0a08;box-shadow:0 30px 80px rgba(0,0,0,.55);flex:none}}
.tel img{{display:block;width:100%}}
</style></head><body><h1>{titulo}</h1><p>{sub}</p><div class="tel"><img src="data:image/png;base64,{img}"></div></body></html>"""


def recorrer(pg, foto) -> None:
	"""Las 8 pantallas, en el orden de TITULARES."""
	def tabbar(n: int) -> None:
		pg.locator("nav.tabbar button, nav.tabbar a").nth(n).click()
		pg.wait_for_timeout(1300)

	def tuercas() -> None:
		pg.evaluate("() => { const k = 'orquestador-demo-v2'; const s = JSON.parse(localStorage.getItem(k)); s.tuercas = 5000; localStorage.setItem(k, JSON.stringify(s)); }")

	def crear(fmt: str, idea: str, chips: tuple[str, ...], nombre: str | None = None, espera: str = ".crear-resultado") -> None:
		tabbar(0)
		pg.locator(f"button.fmt[data-fmt={fmt}]").click()
		pg.locator(".crear-composer textarea").first.fill(idea)
		for q in chips:
			c = pg.locator(".crear-composer button.chip:visible", has_text=q)
			if c.count():
				c.first.click()
		if nombre:
			pg.locator(".crear-composer input").first.fill(nombre)
		## Preguntas obligatorias nuevas: se contesta la primera opción de las que falten.
		for grupo in pg.locator(".crear-composer .chips").all():
			if not pg.locator(".crear-composer p", has_text="Falta").count():
				break
			if grupo.is_visible() and not grupo.locator("button[aria-pressed=true]").count():
				grupo.locator("button.chip").first.click()
				pg.wait_for_timeout(150)
		pg.locator(".crear-composer .btn-brass").click()
		pg.locator(espera).wait_for(timeout=40000)
		pg.wait_for_timeout(1500)

	## 1 - ¿Qué creamos hoy?
	pg.locator(".fmt-seccion").scroll_into_view_if_needed()
	pg.evaluate("window.scrollBy(0, -70)")
	foto()
	## 2 - Un juego: la idea y la entrevista de Chispa.
	pg.locator("button.fmt[data-fmt=juego]").click()
	rapido = pg.locator("button.chip", has_text="Rápido con plantilla")
	if rapido.count():
		rapido.first.click()
	pg.locator("textarea[aria-label='Tu idea']").fill("una gata ninja rápida que salta por los tejados de noche y esquiva ratas robot")
	pg.wait_for_timeout(600)
	for grupo in pg.locator(".entrevista > * .chips, .entrevista > .chips").all():
		if grupo.is_visible() and not grupo.locator("button.chip[aria-pressed=true]").count():
			grupo.locator("button.chip").first.click()
			pg.wait_for_timeout(150)
	## La foto: la idea escrita y las preguntas de Chispa contestadas, justo antes de crear.
	pg.locator("textarea[aria-label='Tu idea']").evaluate("e => e.scrollIntoView({block: 'start'})")
	pg.evaluate("window.scrollBy(0, -150)")
	pg.wait_for_timeout(500)
	foto()
	pg.locator("button.btn-brass").filter(has_text=re.compile("Fabricar|Crear la prueba|Crear el juego")).first.click()
	pg.wait_for_timeout(1200)
	for t in ["Confirmar", "Sí", "Fabricar por", "Crear por"]:
		l = pg.get_by_role("button", name=t)
		if l.count():
			l.first.click()
			break
	pg.wait_for_timeout(20000)
	tuercas()
	pg.goto(pg.url)
	pg.wait_for_timeout(1500)
	## 3 - App: vista previa con datos de verdad dentro.
	crear("app", "Una app para que los socios de mi club de pádel reserven pista y se apunten a torneos",
		("Mi equipo o socios", "Mezcla: algo privado y algo público", "Limpio y sencillo"), "Pádel Albuñán")
	pg.locator(".crear-resultado .btn-brass").click()
	marco_app = pg.frame_locator(".vista-marco")
	marco_app.locator("#correo").fill("ana@ejemplo.es")
	marco_app.locator("#clave").fill("secreto1")
	marco_app.locator("#registrarse").click()
	marco_app.locator("#texto").fill("Pista 2 el jueves a las 19:00")
	marco_app.locator("#guardar").click()
	marco_app.locator("#texto").fill("Torneo de dobles: apuntadas Ana y Lucía")
	marco_app.locator("#guardar").click()
	pg.wait_for_timeout(900)
	foto()
	pg.locator(".vista-cerrar").click()
	## 4 - Web publicada.
	tuercas()
	pg.goto(pg.url)
	pg.wait_for_timeout(1500)
	crear("web", "Web para mi panadería de masa madre: que vean el pan, el horario y que encarguen",
		("Llamar o escribir", "Cálido y artesano"), "Panadería Lua")
	pg.locator(".crear-resultado button", has_text="Publicar").click()
	pg.locator(".crear-publicada").wait_for(timeout=8000)
	pg.locator(".crear-resultado .btn-brass").click()
	pg.frame_locator(".vista-marco").locator("h1").wait_for(timeout=5000)
	pg.wait_for_timeout(900)
	foto()
	pg.locator(".vista-cerrar").click()
	## 5 - Canción.
	tuercas()
	crear("cancion", "Una rumba flamenca sobre el pan de mi abuela, que amasa cantando cada mañana",
		("Rumba", "Mujer", "Alegre", "Español"), espera=".crear-resultado .cancion-audio")
	pg.locator(".cancion-letra summary").click()
	pg.wait_for_timeout(600)
	pg.locator(".crear-resultado").evaluate("e => e.scrollIntoView({block: 'start'})")
	pg.evaluate("window.scrollBy(0, -90)")
	foto()
	## 6 - Vídeo (el de la panadería, hecho en RunPod): fotograma a los 5 s.
	tuercas()
	crear("video", "Un vídeo para mi panadería de masa madre: por qué nuestro pan tarda dos días",
		("Reels, TikTok o Shorts (vertical)", "Anuncio de mi negocio", "Foto realista", "Mujer", "Cercano", "Español"),
		espera=".crear-resultado .video-reproductor")
	## Chromium de pruebas no trae H.264: se enseña la miniatura del vídeo (la portada que pone la app) en su sitio.
	pg.evaluate("""async () => { const v = document.querySelector('.video-reproductor');
		for (let k = 0; k < 30 && !v.poster; k++) await new Promise((ok) => setTimeout(ok, 100));
		const img = document.createElement('img'); img.src = v.poster; img.className = v.className;
		img.style.objectFit = 'cover'; img.style.background = '#000';
		await new Promise((ok) => { img.onload = ok; img.onerror = ok; });
		v.replaceWith(img); }""")
	pg.locator(".video-reproductor").first.evaluate("e => e.scrollIntoView({block: 'start'})")
	pg.evaluate("window.scrollBy(0, -120)")
	pg.wait_for_timeout(600)
	foto()
	## 7 - Cómic (el de Lía, dibujado en RunPod): las páginas que se deslizan.
	tuercas()
	crear("comic", "Una niña detective y su nube parlante descubren quién se lleva las nubes del pueblo",
		("Niños (7-12)", "Misterio", "Línea clara europea", "Corto (4 páginas)", "Español"), espera=".crear-resultado .comic-tira")
	pg.wait_for_timeout(1500)
	pg.locator(".libro-tapa").evaluate("e => e.scrollIntoView({block: 'start'})")
	pg.evaluate("window.scrollBy(0, -100)")
	pg.wait_for_timeout(500)
	foto()
	## 8 - Lanzamiento del cuento: «Hoy toca».
	tuercas()
	crear("libro", "Una nube tímida que no se atreve a llover y una niña con botas rojas que la ayuda a ser valiente",
		("3-6 años", "Valentía", "Acuarela", "Español", "Con narración (audiolibro y vídeo)"), espera=".crear-resultado .libro-caja")
	tabbar(2)
	pg.locator(".creacion-card", has_text="Lía y la nube").first.click()
	pg.wait_for_timeout(900)
	pg.locator(".promo-panel button", has_text="Preparar el lanzamiento").click()
	pg.locator(".promo-dias").wait_for(timeout=30000)
	pg.wait_for_timeout(1500)
	pg.locator(".promo-promesa").evaluate("e => e.scrollIntoView({block: 'start'})")
	pg.evaluate("window.scrollBy(0, -160)")
	pg.wait_for_timeout(500)
	foto()


def main() -> int:
	from playwright.sync_api import sync_playwright
	idioma = sys.argv[1] if len(sys.argv) > 1 else "es"
	SALIDA.mkdir(parents=True, exist_ok=True)
	srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Callado, directory=str(APP / "dist-demo")))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	pantallas: list[bytes] = []
	errores: list[str] = []
	try:
		with sync_playwright() as p:
			b = p.chromium.launch()
			## En español siempre (la demo enseña lo hecho en español); los titulares van en el idioma pedido.
			pg = b.new_page(viewport={"width": 390, "height": 760}, device_scale_factor=2, locale="es-ES")
			## La guía de primera vez ocupa media pantalla: en las capturas, ya vista.
			pg.add_init_script("try { localStorage.setItem('orq_guia_vista', '1'); } catch (e) {}")
			pg.on("pageerror", lambda e: errores.append(str(e)))
			pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
			pg.wait_for_timeout(1000)

			def foto() -> None:
				## Sin rastro de la demo ni avisos flotantes en las capturas de la tienda.
				pg.add_style_tag(content=".demo-band,.toast,.chispa-globo{display:none!important}")
				pg.evaluate("""() => { for (const el of document.querySelectorAll('p, small, div')) {
					if (el.children.length === 0 && /^(Modo demostraci|Demostraci)/.test(el.textContent || '')) el.remove(); } }""")
				pg.wait_for_timeout(400)
				pantallas.append(pg.screenshot())
				print(f"  pantalla {len(pantallas)}", flush=True)

			pg.fill("input[type=email]", "demo@demo.com")
			pg.get_by_role("button", name="Enviarme el código").click()
			pg.wait_for_timeout(900)
			pg.fill("input.code-input", "123456")
			pg.keyboard.press("Enter")
			pg.wait_for_timeout(1500)
			otro = pg.locator("button.btn-brass")
			if pg.locator(".fmt-fila").count() == 0 and otro.count():
				otro.first.click()
				pg.wait_for_timeout(800)
			recorrer(pg, foto)
			marcos = b.new_page(viewport={"width": 1080, "height": 1920})
			sal = SALIDA if idioma == "es" else SALIDA / idioma
			sal.mkdir(parents=True, exist_ok=True)
			for i, (png, (titulo, sub)) in enumerate(zip(pantallas, TITULARES[idioma]), 1):
				marcos.set_content(marco(png, titulo, sub))
				marcos.evaluate("document.fonts.ready")
				marcos.wait_for_timeout(200)
				marcos.screenshot(path=str(sal / f"{i:02d}.png"))
				print(sal / f"{i:02d}.png")
			b.close()
	finally:
		srv.shutdown()
	if errores:
		print("errores de la app:", errores)
		return 1
	return 0 if len(pantallas) == 8 else 1


if __name__ == "__main__":
	sys.exit(main())
