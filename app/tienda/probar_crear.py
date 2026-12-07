"""Recorre «¿Qué creamos hoy?» en la demo (npm run build:demo): elige App, rellena, crea, sigue el trabajo, abre la
vista previa y la prueba; luego Web, Automatización, Canción y Vídeo. Saca capturas a la carpeta que se le pase.

	python3 tienda/probar_crear.py <carpeta_capturas>
"""

import functools
import http.server
import sys
import threading
from pathlib import Path

APP = Path(__file__).resolve().parents[1]


class _Callado(http.server.SimpleHTTPRequestHandler):
	def log_message(self, *a):
		pass


def main() -> int:
	from playwright.sync_api import sync_playwright
	sal = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/capturas_crear")
	sal.mkdir(parents=True, exist_ok=True)
	srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Callado, directory=str(APP / "dist-demo")))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	fallos: list[str] = []
	errores: list[str] = []
	try:
		with sync_playwright() as p:
			b = p.chromium.launch()
			pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="es-ES")
			pg.on("pageerror", lambda e: errores.append(str(e)))
			pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
			pg.wait_for_timeout(1000)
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
			pg.locator(".fmt-seccion").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "1_formatos.png"))
			## Inspírate (galería): un toque en una creación de la comunidad y «Haz uno como este» deja su idea escrita.
			pg.locator("button.fmt[data-fmt=arte]").click()
			pg.locator(".galeria-seccion .galeria-tarjeta").first.wait_for(timeout=8000)
			pg.locator(".galeria-seccion").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "1b_inspirate.png"))
			pg.locator(".galeria-seccion .galeria-tarjeta").first.click()
			pg.locator(".galeria-ficha").wait_for(timeout=4000)
			pg.screenshot(path=str(sal / "1c_inspirate_ficha.png"))
			pg.locator(".galeria-ficha button", has_text="Haz uno como este").click()
			pg.wait_for_timeout(600)
			if "fiesta del pan" not in pg.locator(".crear-composer textarea").first.input_value().lower():
				fallos.append("«Haz uno como este» no escribe la idea")
			## Formatos nuevos (7 dic): precio propio y, en la invitación, vista previa gratis.
			for fmt, precio in (("posts", "60"), ("marca", "60"), ("invitacion", "150"), ("felicitacion", "120")):
				pg.locator(f"button.fmt[data-fmt={fmt}]").click()
				pg.wait_for_timeout(400)
				if pg.locator(".crear-composer .composer-acciones .btn-brass .price").inner_text().strip() != precio:
					fallos.append(f"{fmt}: el precio no es {precio}")
			if not pg.locator(".crear-composer .btn-previa").is_hidden():
				fallos.append("la felicitación no debería tener vista previa de web")
			pg.locator("button.fmt[data-fmt=invitacion]").click()
			pg.wait_for_timeout(400)
			if pg.locator(".crear-composer .btn-previa").is_hidden():
				fallos.append("la invitación no enseña la vista previa gratis")
			pg.screenshot(path=str(sal / "1d_invitacion.png"))
			## App
			pg.locator("button.fmt[data-fmt=app]").click()
			pg.wait_for_timeout(300)
			pg.locator(".crear-composer textarea").first.fill("Una app para que los socios de mi club de pádel reserven pista y se apunten a torneos")
			## Ayudante de la idea: medidor al momento y «Mejorar con IA».
			if "Tu idea:" not in pg.locator(".idea-fuerza").inner_text():
				fallos.append("no hay medidor de la idea")
			pg.locator(".btn-pulir").click()
			pg.locator(".idea-propuesta button", has_text="Usar esta versión").click(timeout=8000)
			pg.locator(".idea-falta .chip").first.click()
			pg.locator(".idea-propuesta").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "2a_mejorar_idea.png"))
			if "Pantallas" not in pg.locator(".crear-composer textarea").first.input_value():
				fallos.append("«Usar esta versión» no pone la idea mejorada")
			for q in ("Reservas y citas", "Mi equipo o socios", "Mezcla: algo privado y algo público", "Limpio y sencillo"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer input").first.fill("Pádel Albuñán")
			pg.screenshot(path=str(sal / "2_app_compositor.png"), full_page=True)
			if pg.locator(".crear-composer .btn-brass").is_disabled():
				fallos.append("el boton de crear sigue desactivado con todo relleno: " + pg.locator(".crear-nota").inner_text())
			else:
				pg.locator(".crear-composer .btn-brass").click()
				pg.locator(".crear-resultado").wait_for(timeout=30000)
				pg.wait_for_timeout(600)
				pg.screenshot(path=str(sal / "3_app_lista.png"), full_page=True)
				pg.locator(".crear-resultado .btn-brass").click()
				marco = pg.frame_locator(".vista-marco")
				marco.locator("#correo").fill("ana@prueba.es")
				marco.locator("#clave").fill("secreto1")
				marco.locator("#registrarse").click()
				marco.locator("#texto").fill("Reservar pista el jueves a las 19:00")
				marco.locator("#guardar").click()
				marco.locator("text=Reservar pista el jueves").wait_for(timeout=5000)
				pg.screenshot(path=str(sal / "4_app_vista.png"))
				pg.locator(".vista-cerrar").click()
			## Web (la demo empieza con 1500 tuercas: se recarga para seguir probando)
			pg.evaluate("() => { const k = 'orquestador-demo-v2'; const s = JSON.parse(localStorage.getItem(k)); s.tuercas = 5000; localStorage.setItem(k, JSON.stringify(s)); }")
			pg.goto(pg.url)
			pg.wait_for_timeout(1500)
			pg.locator("button.fmt[data-fmt=web]").click()
			## Ideas para empezar: un toque escribe la idea.
			pg.locator(".ideas-inicio summary").click()
			pg.locator(".idea-inicio").first.click()
			if "taller de reformas" not in pg.locator(".crear-composer textarea").first.input_value():
				fallos.append("las ideas para empezar no escriben la idea")
			pg.locator(".crear-composer textarea").first.fill("Web para mi panadería de masa madre: que vean el pan, el horario y que encarguen")
			pg.locator(".crear-composer input").first.fill("Panadería Lua")
			for q in ("Negocio local", "Llamar o escribir", "Cálido y artesano"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".crear-resultado").wait_for(timeout=30000)
			pg.locator(".crear-resultado .btn-brass").click()
			pg.frame_locator(".vista-marco").locator("h1").wait_for(timeout=5000)
			pg.wait_for_timeout(500)
			pg.screenshot(path=str(sal / "5_web_vista.png"))
			pg.locator(".vista-cerrar").click()
			pg.locator(".crear-resultado button", has_text="Publicar").click()
			pg.locator(".crear-publicada").wait_for(timeout=8000)
			pg.locator(".crear-publicada").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "5b_web_publicada.png"))
			if "github.io/orquestador-web/s/" not in pg.locator(".crear-publicada a").inner_text():
				fallos.append("la web publicada no enseña su direccion")
			pg.locator(".dominio summary").click()
			if "Redirección" not in pg.locator(".dominio").inner_text():
				fallos.append("no explica cómo usar un dominio propio")
			pg.locator(".crear-resultado .btn-brass").click()
			pg.frame_locator(".vista-marco").locator("h1").wait_for(timeout=5000)
			pg.locator(".vista-anchos button", has_text="Ordenador").click()
			pg.set_viewport_size({"width": 1280, "height": 800})
			pg.wait_for_timeout(400)
			pg.screenshot(path=str(sal / "6_web_vista_pc.png"))
			pg.set_viewport_size({"width": 390, "height": 844})
			pg.locator(".vista-cerrar").click()
			## Automatizacion
			pg.goto(pg.url)
			pg.wait_for_timeout(1500)
			pg.locator("button.fmt[data-fmt=flujo]").click()
			pg.locator(".crear-composer textarea").first.fill("Cuando alguien rellene el formulario de mi web, que la IA le conteste y a mí me llegue un aviso")
			for q in ("Cuando alguien rellena un formulario", "Correo"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".crear-resultado").wait_for(timeout=30000)
			pg.locator(".crear-resultado .btn-brass").click()
			pg.locator(".flujo-pasos").wait_for(timeout=5000)
			pg.screenshot(path=str(sal / "7_flujo.png"), full_page=True)
			## Encenderla y conectarla: panel de control en Mis creaciones
			pg.locator(".btn-encender").click()
			pg.locator(".flujo-interruptor").wait_for(timeout=8000)
			pg.locator(".flujo-campo textarea").first.fill("¿Abrís el domingo?")
			pg.locator(".flujo-campo input").first.fill("ana@ejemplo.es")
			pg.locator(".flujo-panel button", has_text="Probar ahora").click()
			pg.locator(".flujo-envio").first.wait_for(timeout=8000)
			pg.locator(".flujo-envio").first.scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "7c_flujo_prueba.png"))
			pg.locator(".flujo-interruptor").click()
			pg.wait_for_timeout(800)
			if "Encendida" not in pg.locator(".flujo-encendido").inner_text():
				fallos.append("no se enciende la automatizacion")
			pg.screenshot(path=str(sal / "7b_flujo_panel.png"), full_page=True)
			## Cancion (vuelve al Taller: la app recuerda la ultima pestaña)
			pg.locator("nav.tabbar button, nav.tabbar a").nth(0).click()
			pg.wait_for_timeout(1500)
			pg.locator("button.fmt[data-fmt=cancion]").click()
			pg.locator(".crear-composer textarea").first.fill("Una rumba flamenca sobre el pan de mi abuela, que amasa cantando cada mañana")
			for q in ("Rumba", "Mujer", "Alegre", "Español"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			## En vivo: la letra se lee al momento y se puede pedir un cambio antes de grabarla.
			pg.locator(".vivo-pausa textarea").wait_for(timeout=20000)
			pg.locator(".crear-ev-leer .crear-ev-texto", has_text="Masa").wait_for(timeout=5000)
			pg.locator(".vivo-pausa textarea").fill("Que el estribillo sea más alegre")
			pg.locator(".vivo-pausa button", has_text="Pedir este cambio").click()
			pg.locator(".crear-ev-txt", has_text="Apunto tu cambio").wait_for(timeout=8000)
			pg.locator(".vivo-vitrina img").wait_for(timeout=20000)
			pg.screenshot(path=str(sal / "9a_cancion_en_vivo.png"))
			pg.locator(".crear-resultado .cancion-audio").wait_for(timeout=30000)
			pg.locator(".cancion-letra summary").click()
			pg.locator(".cancion-letra pre").wait_for(timeout=5000)
			pg.locator(".crear-resultado").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "9_cancion.png"))
			if not pg.locator(".cancion-audio").get_attribute("src"):
				fallos.append("la cancion no tiene audio")
			## Video
			pg.locator("nav.tabbar button, nav.tabbar a").nth(0).click()
			pg.wait_for_timeout(1500)
			pg.locator("button.fmt[data-fmt=video]").click()
			pg.locator(".crear-composer textarea").first.fill("Un vídeo para mi panadería de masa madre: por qué nuestro pan tarda dos días y que vengan a probarlo")
			for q in ("Reels, TikTok o Shorts (vertical)", "Curiosidades", "Foto realista", "Mujer", "Cercano", "Español"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".vivo-pausa button", has_text="Seguir así").click(timeout=20000)
			pg.locator(".crear-ev-txt", has_text="Sigo adelante").first.wait_for(timeout=8000)
			pg.locator(".crear-resultado .video-reproductor").wait_for(timeout=30000)
			pg.wait_for_timeout(800)
			pg.locator(".crear-resultado").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "10_video.png"))
			if not pg.locator(".video-reproductor").get_attribute("src"):
				fallos.append("el video no tiene archivo")
			pg.locator(".video-caja summary").click()
			pg.locator(".video-caja pre").wait_for(timeout=5000)
			## Cuento (recarga tuercas: la demo no da para todo)
			pg.evaluate("() => { const k = 'orquestador-demo-v2'; const s = JSON.parse(localStorage.getItem(k)); s.tuercas = 5000; localStorage.setItem(k, JSON.stringify(s)); }")
			pg.goto(pg.url)
			pg.wait_for_timeout(1500)
			pg.locator("nav.tabbar button, nav.tabbar a").nth(0).click()
			pg.wait_for_timeout(1200)
			pg.locator("button.fmt[data-fmt=libro]").click()
			pg.locator(".crear-composer textarea").first.fill("Una nube tímida que no se atreve a llover y una niña con botas rojas que la ayuda a ser valiente")
			for q in ("3-6 años", "Valentía", "Acuarela", "Español", "Con narración (audiolibro y vídeo)"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".crear-resultado .libro-caja").wait_for(timeout=30000)
			pg.wait_for_timeout(800)
			pg.locator(".crear-resultado").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "11_cuento.png"))
			if not pg.locator(".libro-tapa").get_attribute("src"):
				fallos.append("el cuento no enseña la portada")
			## Cómic
			pg.locator("nav.tabbar button, nav.tabbar a").nth(0).click()
			pg.wait_for_timeout(1200)
			pg.locator("button.fmt[data-fmt=comic]").click()
			pg.locator(".crear-composer textarea").first.fill("Una niña detective y su nube parlante descubren quién se lleva las nubes del pueblo")
			for q in ("Niños (7-12)", "Misterio", "Línea clara europea", "Corto (4 páginas)", "Español"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".crear-resultado .comic-tira").wait_for(timeout=30000)
			pg.wait_for_timeout(1200)
			pg.locator(".crear-resultado").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "11b_comic.png"))
			if pg.locator(".comic-pagina").count() != 4:
				fallos.append(f"el cómic enseña {pg.locator('.comic-pagina').count()} páginas (esperaba 4)")
			if not pg.locator(".crear-resultado button", has_text="CBZ").count():
				fallos.append("el cómic no ofrece el CBZ")
			## Libro largo: el precio sube con la extensión (7 dic)
			pg.locator("nav.tabbar button, nav.tabbar a").nth(0).click()
			pg.wait_for_timeout(1200)
			pg.locator("button.fmt[data-fmt=obra]").click()
			pg.locator(".crear-composer textarea").first.fill("Una novela corta de misterio en un pueblo de la Alpujarra con una farmacéutica que recibe cartas")
			for q in ("Novela", "Adultos", "Emocionante", "Corto (3-6 capítulos)", "Español"):
				pg.locator(".crear-composer button.chip", has_text=q).first.click()
			corto = pg.locator(".crear-composer .btn-brass .price").first.inner_text().strip()
			pg.locator(".crear-composer button.chip", has_text="Largo (10-16 capítulos)").first.click()
			pg.wait_for_timeout(200)
			largo = pg.locator(".crear-composer .btn-brass .price").first.inner_text().strip()
			if (corto, largo) != ("120", "450"):
				fallos.append(f"el libro no cambia de precio con la extensión: corto {corto}, largo {largo}")
			antes = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			pg.locator(".crear-composer .btn-brass").click()
			pg.locator(".crear-resultado .libro-caja").wait_for(timeout=30000)
			despues = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			if antes - despues != 450:
				fallos.append(f"el libro largo cobró {antes - despues} tuercas (esperaba 450)")
			## Mis creaciones
			pg.locator("nav.tabbar button, nav.tabbar a").nth(2).click()
			pg.wait_for_timeout(1200)
			pg.screenshot(path=str(sal / "8_creaciones.png"), full_page=True)
			if pg.locator(".creacion-card").count() < 8:
				fallos.append(f"Mis creaciones enseña {pg.locator('.creacion-card').count()} creaciones (esperaba 8)")
			## Cambiar el libro: un capítulo a mano (gratis) y otro con IA
			pg.locator(".creacion-card", has_text="farera").first.click()
			pg.locator(".editar-libro .editar-texto").wait_for(timeout=10000)
			pg.locator(".editar-libro .editar-texto").fill("Texto nuevo del primer capítulo, escrito a mano por la autora. " * 20)
			t0 = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			pg.locator(".editar-libro button", has_text="Guardar").click()
			pg.locator(".editar-libro .status.ok").wait_for(timeout=15000)
			pg.locator(".editar-libro .editar-cap").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "13_editar_libro.png"))
			if pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas") != t0:
				fallos.append("editar un capítulo a mano ha cobrado tuercas")
			pg.locator(".editar-libro .com-pestana", has_text="Pídelo").click()
			pg.locator(".editar-libro textarea[maxlength='800']").fill("Más diálogo entre Marta y su hermano")
			pg.locator(".editar-libro button", has_text="Reescribir").click()
			pg.wait_for_timeout(3500)
			pg.screenshot(path=str(sal / "14_reescribir.png"))
			if t0 - pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas") != 25:
				fallos.append("reescribir un capítulo no cobró 25 tuercas")
			pg.locator("nav.tabbar button, nav.tabbar a").nth(2).click()
			pg.wait_for_timeout(1200)
			## Cambiar el cómic: un bocadillo a mano (gratis)
			pg.locator(".creacion-card", has_text="Lía").filter(has_text="Cómic").first.click()
			pg.locator(".editar-comic .editar-vineta").first.wait_for(timeout=10000)
			pg.locator(".editar-comic .editar-vineta").nth(1).locator("input").first.fill("¿Quién se ha llevado las nubes?")
			t1 = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			pg.locator(".editar-comic button", has_text="Guardar textos").click()
			pg.locator(".editar-comic .status.ok").wait_for(timeout=15000)
			pg.locator(".editar-comic .editar-vinetas").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "15_editar_comic.png"))
			if pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas") != t1:
				fallos.append("cambiar un bocadillo ha cobrado tuercas")
			pg.locator("nav.tabbar button, nav.tabbar a").nth(2).click()
			pg.wait_for_timeout(1200)
			## Cambiar el cuento: el texto de una página a mano (gratis)
			pg.locator(".creacion-card", has_text="nube").filter(has_text="Cuento").first.click()
			pg.locator(".editar-cuento .editar-vineta textarea").first.wait_for(timeout=10000)
			pg.locator(".editar-cuento .editar-vineta textarea").nth(2).fill("Nimbo se escondió detrás de la luna.")
			t2 = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			pg.locator(".editar-cuento button", has_text="Guardar textos").click()
			pg.locator(".editar-cuento .status.ok").wait_for(timeout=15000)
			if pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas") != t2:
				fallos.append("cambiar el texto del cuento ha cobrado tuercas")
			pg.locator("nav.tabbar button, nav.tabbar a").nth(2).click()
			pg.wait_for_timeout(1200)
			## Cambiar la canción: otro estilo cobra 50
			pg.locator(".creacion-card").filter(has_text="Canción").first.click()
			pg.locator(".editar-cancion details").nth(1).wait_for(timeout=10000)
			pg.locator(".editar-cancion summary", has_text="Otro estilo").click()
			pg.locator(".editar-cancion input[placeholder*='rockera']").fill("Más rockera con voz de hombre")
			t3 = pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas")
			pg.locator(".editar-cancion button", has_text="Grabar con otro estilo").click()
			pg.locator(".editar-cancion .status.ok").wait_for(timeout=15000)
			if t3 - pg.evaluate("() => JSON.parse(localStorage.getItem('orquestador-demo-v2')).tuercas") != 50:
				fallos.append("grabar la canción con otro estilo no cobró 50 tuercas")
			pg.locator("nav.tabbar button, nav.tabbar a").nth(2).click()
			pg.wait_for_timeout(1200)
			## Piloto de marketing del cuento: plan de 14 días
			pg.locator(".creacion-card", has_text="Lía").first.click()
			pg.wait_for_timeout(800)
			pg.locator(".promo-panel button", has_text="Preparar el lanzamiento").click()
			pg.locator(".promo-dias").wait_for(timeout=30000)
			pg.wait_for_timeout(800)
			pg.locator(".promo-panel", has_text="Tu lanzamiento").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "12_promo.png"))
			if pg.locator(".promo-dia").count() != 12:
				fallos.append(f"el plan tiene {pg.locator('.promo-dia').count()} días (esperaba 12)")
			if "día 1" not in pg.locator(".promo-dia.siguiente").inner_text():
				fallos.append("no destaca el primer día como «Hoy toca»")
			pg.locator(".promo-dia.siguiente button", has_text="Marcar como hecho").click()
			if "día 2" not in pg.locator(".promo-dia.siguiente").inner_text():
				fallos.append("al marcar un día como hecho no pasa al siguiente")
			pg.locator(".promo-dia.siguiente").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "12b_promo_dia2.png"))
			## YouTube: el vídeo de la panadería, a su canal (en la demo se conecta al momento)
			pg.locator(".fmt-cab-volver, .sheet-head button", has_text="Volver").first.click()
			pg.wait_for_timeout(800)
			pg.locator(".creacion-card", has_text="El pan").first.click()
			pg.wait_for_timeout(800)
			## Cambio en el vídeo: se rehace guiado por el cambio.
			pg.locator(".cambio-panel .chip", has_text="Más corto y directo").click()
			pg.locator(".cambio-panel button", has_text="Hacer el cambio").click()
			pg.locator(".cambio-panel", has_text="ya tienes la versión nueva").wait_for(timeout=15000)
			yt = pg.locator(".yt-panel")
			yt.locator("button", has_text="Conectar mi canal").click()
			pg.locator(".yt-panel button", has_text="Subir público").click()
			pg.locator(".yt-panel button", has_text="Ver en YouTube").wait_for(timeout=15000)
			pg.locator(".yt-panel").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "13_youtube.png"))
			if "público" not in pg.locator(".yt-panel").inner_text():
				fallos.append("YouTube no dice que se subió público")
			## Google Play para la app del club de pádel: publicar, preparar el .aab y enlazar con la huella de Play
			pg.locator(".fmt-cab-volver, .sheet-head button", has_text="Volver").first.click()
			pg.wait_for_timeout(800)
			pg.locator(".creacion-card", has_text="Notas Lua").first.click()
			pg.wait_for_timeout(800)
			## Pedir un cambio a la app ya entregada: sale como versión nueva.
			pg.locator(".cambio-panel textarea").fill("Añade un botón para compartir la nota por WhatsApp")
			pg.locator(".cambio-panel button", has_text="Hacer el cambio").click()
			pg.locator(".cambio-panel", has_text="ya tienes la versión nueva").wait_for(timeout=15000)
			pg.locator(".cambio-panel").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "13b_cambio_app.png"))
			## Galería: compartir la app en «Inspírate».
			pg.locator(".galeria-panel input").fill("Dani")
			pg.locator(".galeria-panel button", has_text="Compartir en la galería").click()
			pg.locator(".galeria-panel", has_text="Compartida").wait_for(timeout=8000)
			## Retoques a mano (gratis): cambiar un texto y guardar; sale versión nueva sin gastar tuercas.
			antes = pg.locator(".tuercas, .saldo").first.inner_text() if pg.locator(".tuercas, .saldo").count() else ""
			pg.locator(".panel-retoques summary").click()
			pg.locator(".retoque-campo").first.wait_for(timeout=8000)
			pg.locator(".retoque-campo").first.fill("Texto retocado a mano")
			pg.locator(".panel-retoques button", has_text="Guardar 1 retoque").click()
			pg.locator(".panel-retoques", has_text="Hecho").wait_for(timeout=15000)
			pg.locator(".panel-retoques").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "13c_retoques.png"))
			if antes and pg.locator(".tuercas, .saldo").first.inner_text() != antes:
				fallos.append("los retoques han cobrado tuercas")
			if "Primero publica la app" not in pg.locator(".android-panel").inner_text():
				fallos.append("Google Play no pide publicar antes la app")
			pg.locator(".crear-resultado button", has_text="Publicar").click()
			pg.locator(".crear-publicada").wait_for(timeout=8000)
			pg.locator(".fmt-cab-volver, .sheet-head button", has_text="Volver").first.click()
			pg.wait_for_timeout(800)
			pg.locator(".creacion-card", has_text="Notas Lua").first.click()
			pg.wait_for_timeout(800)
			pg.locator(".android-panel button", has_text="Preparar para Google Play").click()
			pg.locator(".android-panel button", has_text="Descargar .aab").wait_for(timeout=15000)
			pg.locator(".android-panel input").fill("ab:cd:" + ":".join(["12"] * 30))
			pg.locator(".android-panel button", has_text="Guardar y enlazar").click()
			pg.wait_for_timeout(1200)
			pg.locator(".android-panel").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "14_android.png"))
			if "Enlazada" not in pg.locator(".android-panel").inner_text():
				fallos.append("no se enlaza la app de Android con la huella de Play")
			b.close()
	finally:
		srv.shutdown()
	for e in errores:
		print("ERROR JS", e)
	for f in fallos:
		print("FALLO", f)
	print("TODO BIEN" if not fallos and not errores else "HAY FALLOS")
	return 0 if not fallos and not errores else 1


if __name__ == "__main__":
	sys.exit(main())
