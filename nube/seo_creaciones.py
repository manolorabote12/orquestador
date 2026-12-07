"""Páginas para buscadores de todo lo que se puede crear (7 dic), no solo juegos: lo que la gente busca de verdad
(«crear web para restaurante con IA», «canción personalizada de cumpleaños», «hacer un logo con IA»...).

	paginas(salida, pagina_fn, web, galeria) -> lista de rutas creadas

Una página por tipo de web y de app (las mismas opciones que la app, con su oficio de fabrica/web/tipos.py) y una por
cada formato (canción, vídeo, cuento, cómic, libro, arte, posts, marca, invitación, felicitación, pódcast). Cada una
lleva qué incluye, precio, cómo se hace, ejemplos de la galería si los hay y el botón que abre la app en ese formato.
"""

from __future__ import annotations

import html
import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "fabrica"))

from web import tipos  # noqa: E402

TECNICO = re.compile(r"app\.js|localStorage|iframe|CSS|\bJS\b|px\b|res://|<|>|\bjson\b|\bAPI\b|SVG|caracteres por línea|Stripe", re.I)

FORMATOS = {
	"cancion": ("Canción personalizada con IA", "Una canción con tu historia: letra, voz, música, portada y vídeo con la letra, lista para Spotify y YouTube.",
		["Letra escrita para tu historia, con estribillo pegadizo", "Voz y música en el estilo que elijas (pop, rumba, balada, reguetón...)",
		 "Un oyente automático comprueba que la letra se entiende", "Portada y vídeo con la letra sincronizada"], 120),
	"felicitacion": ("Canción de felicitación con su nombre", "Felicita un cumpleaños, una boda o una jubilación con una canción hecha para esa persona, con su nombre en el estribillo.",
		["Su nombre y vuestros recuerdos en la letra", "El estilo que más le guste", "Vídeo con la letra para mandar por WhatsApp", "Lista en unos minutos"], 120),
	"video": ("Vídeo para YouTube, Reels y TikTok con IA", "Cuenta el tema y la IA escribe el guion, pone la voz, crea las imágenes animadas y la música.",
		["Guion con gancho en los 3 primeros segundos", "Voz natural en tu idioma y subtítulos", "Escenas animadas hechas para tu tema", "Vertical u horizontal, con miniatura"], 360),
	"libro": ("Cuento infantil personalizado con IA", "Un cuento ilustrado con tu protagonista, para imprimir, leer en el móvil y escuchar con audiolibro.",
		["Historia con un protagonista y un mensaje", "Ilustraciones del mismo estilo en cada página", "PDF para imprimir y libro electrónico", "Audiolibro narrado"], 320),
	"comic": ("Cómic personalizado con IA", "Tu historia en viñetas, con bocadillos y onomatopeyas: de un cómic corto a un número de 24 páginas, un capítulo de manga, un webtoon o un álbum de 48 páginas.",
		["Guion con giro y final", "Viñetas dibujadas con personajes que se reconocen", "Bocadillos legibles y bien colocados", "PDF y libro electrónico"], 260),
	"obra": ("Escribe un libro con IA: guías, relatos y recetarios", "Un libro completo con capítulos, portada e interior maquetado para imprimir o vender en Amazon.",
		["Índice y capítulos con tu enfoque", "Portada y contraportada", "Maquetación para imprimir", "Ficha para publicar en Amazon KDP"], 120),
	"arte": ("Pósters, logos y portadas con IA", "Cuatro versiones de tu pieza, la mejor ampliada para imprimir y adaptada a cada red social.",
		["Cuatro composiciones distintas, puntuadas", "Texto escrito letra a letra", "Lista para imprimir en A4, A3 o 50x70", "Pack con los tamaños de cada red"], 20),
	"posts": ("Carruseles para Instagram y LinkedIn con IA", "De 5 a 8 diapositivas con el texto bien escrito, el PDF para LinkedIn y el texto del post con hashtags.",
		["Una idea por diapositiva, la primera engancha", "Texto siempre legible y bien escrito", "PDF para LinkedIn", "Texto del post y hashtags listos para pegar"], 60),
	"marca": ("Crea tu logo y tu kit de marca con IA", "Logo, colores, tipografía, eslogan, tarjeta de visita y hoja de marca, y todo lo que crees después sale con tu marca.",
		["Cuatro logos distintos, con fondo transparente", "Paleta de 5 colores con nombre", "Tarjeta de visita lista para imprimir", "Hoja de marca en PDF"], 60),
	"invitacion": ("Invitación de boda o evento con web", "Una web-invitación preciosa con cuenta atrás, cómo llegar, programa y confirmar asistencia, para mandar por WhatsApp.",
		["Cuenta atrás y añadir al calendario", "Cómo llegar con el mapa", "Programa del día", "Confirmar asistencia por WhatsApp o correo"], 150),
	"podcast": ("Pódcast con IA: dos voces que conversan", "Un episodio de 3 a 15 minutos con dos presentadores, sintonía, portada y vídeo para YouTube.",
		["Guion con dos voces que se complementan", "Sonido a -16 LUFS, como los pódcast de verdad", "Portada de 3000 px para Spotify", "Transcripción y capítulos"], 90),
	"flujo": ("Automatizaciones con IA sin programar", "Que la IA haga tareas por ti: responder formularios, avisarte por Telegram, resumir correos...",
		["Se dispara sola (formulario, hora, mensaje)", "La IA hace el trabajo", "Te avisa donde quieras", "La pruebas con ejemplos antes de encenderla"], 25),
}


def _slug(t: str) -> str:
	t = unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()
	return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def incluye(guia: str) -> list[str]:
	"""Del oficio interno de cada tipo, las frases que entiende un cliente (sin nada técnico)."""
	frases = [f.strip(" .") for f in re.split(r"(?<=[.])\s+", guia) if f.strip()]
	out = []
	for f in frases:
		f = re.sub(r"\s*\([^)]*\)", "", f).strip(" .")
		if f and not TECNICO.search(f) and 12 <= len(f) <= 170:
			out.append(f[0].upper() + f[1:] + ".")
	return out[:5]


def paginas(salida: Path, pagina, web: str, galeria: list[dict] | None = None) -> list[str]:
	e = lambda t: html.escape(str(t), quote=True)  # noqa: E731
	carpeta = salida / "crear-con-ia"
	carpeta.mkdir(parents=True, exist_ok=True)
	galeria = galeria or []
	rutas: list[str] = []
	titulos: dict[str, str] = {}

	def ejemplos(formato: str, prof: str) -> str:
		items = [g for g in galeria if g.get("formato") == formato and g.get("imagen")][:6]
		if not items:
			return ""
		return ('<h2>Hecho por la comunidad</h2><div class="galeria">' + "".join(
			f'<a href="{prof}app/?inspirar={e(g["project_id"])}"><img loading="lazy" alt="" src="{e(g["imagen_url"])}"><b>{e(g["titulo"])}</b>'
			f'<small>Haz uno como este</small></a>' for g in items) + "</div>")

	def escribir(slug: str, titulo: str, desc: str, puntos: list[str], precio: int, formato_app: str, formato_galeria: str, extra: str = "") -> None:
		ruta = f"crear-con-ia/{slug}.html"
		prof = "../"
		ld = {"@context": "https://schema.org", "@type": "Service", "name": titulo, "description": desc,
			"provider": {"@type": "Organization", "name": "Orquestador"}, "areaServed": "ES",
			"offers": {"@type": "Offer", "priceCurrency": "EUR", "price": round(precio * 29.99 / 2000, 2)}}
		cuerpo = (f'<h1>{e(titulo)}</h1><p class="lead">{e(desc)}</p>'
			f'<p class="acciones"><a class="btn" href="{prof}app/?crear={e(formato_app)}">Empezar gratis</a></p>'
			+ (f'<h2>Qué incluye</h2><ul class="pasos">' + "".join(f"<li>{e(p)}</li>" for p in puntos) + "</ul>" if puntos else "")
			+ extra
			+ '<h2>Cómo se hace</h2><ol class="pasos"><li>Lo cuentas con tus palabras y eliges entre opciones de un toque.</li>'
			'<li>Lo ves crearse en directo y, en el momento clave, puedes pedir cambios.</li><li>Te lo llevas listo para usar, compartir o publicar.</li></ol>'
			f'<h2>Precio</h2><p>Desde {precio} tuercas (unos {f'{precio * 29.99 / 2000:.2f}'.replace('.', ',')} € con el pack grande). Si algo falla, te las devolvemos.</p>'
			+ ejemplos(formato_galeria, prof)
			+ f'<p class="acciones"><a class="btn" href="{prof}app/?crear={e(formato_app)}">Crear el mío</a> <a href="index.html">Todo lo que puedes crear</a></p>')
		(salida / ruta).write_text(pagina("es", titulo, desc[:160], cuerpo, ruta, web,
			f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'), encoding="utf-8")
		rutas.append(ruta)
		titulos[ruta] = titulo

	for nombre, guia in tipos.TIPOS_WEB.items():
		escribir(f"web-{_slug(nombre)}", f"Crea la web de tu {nombre.lower()} con IA",
			f"La web de tu {nombre.lower()} hecha con IA en minutos: diseño propio, textos de verdad, lista para el móvil y con dirección propia. Vista previa gratis antes de pagar.",
			incluye(guia), 150, "web", "web")
	for nombre, guia in tipos.TIPOS_APP.items():
		escribir(f"app-{_slug(nombre)}", f"Crea una app de {nombre.lower()} con IA",
			f"Tu app de {nombre.lower()} hecha con IA: pantallas pensadas para el móvil, datos guardados, cuentas y lista para Google Play. Vista previa gratis antes de pagar.",
			incluye(guia), 220, "app", "app")
	for f, (titulo, desc, puntos, precio) in FORMATOS.items():
		galeria_de = {"felicitacion": "cancion", "posts": "arte", "marca": "arte", "invitacion": "web"}.get(f, f)
		escribir(_slug(titulo), titulo, desc, puntos, precio, f, galeria_de)

	## Índice
	enlaces = "".join(f'<li><a href="{Path(r).name}">{e(titulos[r])}</a></li>' for r in rutas)
	(carpeta / "index.html").write_text(pagina("es", "Todo lo que puedes crear con IA", "Webs, apps, canciones, vídeos, cuentos, cómics, logos, posts e invitaciones hechos con IA a partir de tus palabras.",
		f'<h1>Todo lo que puedes crear con IA</h1><ul class="pasos">{enlaces}</ul>', "crear-con-ia/index.html", web), encoding="utf-8")
	rutas.append("crear-con-ia/index.html")
	return rutas
