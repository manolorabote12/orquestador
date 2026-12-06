"""El oficio de cada tipo de web y de app (5 dic): lo que hace bueno a cada sector, para que el estudio no haga
siempre la misma web o la misma app con otro color. La app pregunta «¿Qué tipo de web/app?» (y extras e idiomas) y
aquí se convierte en una guía que se añade al encargo.

	guia("web", entrevista) -> texto (vacío si no hay nada que añadir)
Las claves son las mismas opciones que enseña la app (app/src/vistas/crear.ts); un tipo escrito a mano («Otro…»)
se busca por palabras y, si no casa con ninguno, va la guía general.
"""

import unicodedata

TIPOS_WEB: dict[str, str] = {
	"Negocio local": "Lo primero: qué ofreces, dónde y cómo contactar (botón de llamar o WhatsApp fijo en el móvil). "
		"Horario y mapa de cómo llegar (enlace a Google Maps con la dirección, sin iframe pesado). Fotos reales del sitio.",
	"Restaurante o bar": "La carta es la estrella: secciones (entrantes, principales...), precios alineados, alérgenos con "
		"iconos y leyenda, fácil de leer en el móvil con una mano. Reservar por teléfono o WhatsApp siempre visible. "
		"Fotos de platos que den hambre, horario y cómo llegar. Si hay menú del día, bloque propio arriba.",
	"Tienda online": "Catálogo con fichas (foto grande, nombre, precio, variantes como talla o color), filtros por "
		"categoría y buscador. Carrito de verdad en app.js (guardado en localStorage, sumar/restar, total, vaciar) y un "
		"botón de pedido: manda el pedido completo por WhatsApp o correo con productos, cantidades y total, o va al enlace "
		"de pago de Stripe si el cliente lo dio. Envíos, devoluciones y contacto visibles. Nunca precios inventados. Si NO "
		"dio precios, no hay carrito con total (sería incoherente): cada ficha lleva «Pedir por WhatsApp» con el producto "
		"ya escrito en el mensaje, y una lista de deseos opcional que manda todos los elegidos de una vez. Fotos de "
		"producto pintadas enteras sobre un fondo limpio del mismo estilo (nada de recortes con restos de fondo).",
	"Portfolio": "El trabajo manda: galería grande con proyectos (portada, título, una línea de qué se hizo) y página o "
		"vista de cada proyecto. Poca palabra, mucha imagen, una tipografía con personalidad. Contacto claro al final.",
	"Blog o revista": "Portada con el artículo destacado y lista de los últimos; página de artículo cómoda de leer (65-75 "
		"caracteres por línea, 18 px, buen interlineado), categorías, tiempo de lectura y compartir. Escribe 3 artículos "
		"de verdad sobre el tema del cliente (útiles, nada de relleno).",
	"Landing de producto": "Una sola página que vende una cosa: titular con la promesa, la imagen del producto, 3 beneficios "
		"concretos, cómo funciona en pasos, preguntas frecuentes y la llamada a la acción repetida. Sin menú que distraiga.",
	"Evento o boda": "Fecha, hora y lugar arriba, con cuenta atrás en vivo (app.js). Programa por horas, cómo llegar, "
		"alojamiento cerca si aplica y confirmar asistencia (formulario que abre WhatsApp o correo con los datos). "
		"Botón «Añadir al calendario» que descarga un .ics generado en el navegador.",
	"Academia o cursos": "Cursos como fichas (nivel, duración, horario, precio si lo dio), qué aprenderás, para quién es, "
		"el profesorado y cómo apuntarse. Preguntas frecuentes y un calendario de próximas fechas.",
	"Inmobiliaria": "Buscador y filtros de inmuebles (precio, habitaciones, zona) sobre una lista en JSON dentro de la web, "
		"fichas con galería, datos clave en iconos (m², habitaciones, baños) y contacto por inmueble. Usa solo inmuebles "
		"que dé el cliente; si no hay, enseña cómo será con 2-3 ejemplos marcados como «Ejemplo».",
	"Clínica o salud": "Confianza ante todo: servicios explicados claro, el equipo con su especialidad, pedir cita (teléfono "
		"o WhatsApp), ubicación y horario. Tono sereno y colores limpios. Nada de promesas médicas ni diagnósticos.",
	"Gimnasio o entrenador": "Energía: fotos con movimiento, horarios de clases en una tabla por días, tarifas, primera "
		"clase gratis o prueba si lo ofrece, y apuntarse en un toque.",
	"Hotel o casa rural": "Las fotos venden: galería a pantalla completa, habitaciones con capacidad y servicios, la zona y "
		"qué hacer cerca, y reservar (teléfono, WhatsApp o enlace a su motor de reservas).",
	"Asociación u ONG": "La causa en una frase, lo que se ha conseguido (solo cifras que dé el cliente), cómo ayudar "
		"(hacerse socio, voluntariado, donar con su enlace) y transparencia.",
	"Música o artista": "Estética de la propia obra: lanzamiento destacado, enlaces a plataformas, fechas de conciertos, "
		"galería, biografía corta y contacto para contratación.",
	"Videojuego": "Tráiler o capturas arriba, el gancho del juego en una frase, características con imágenes, plataformas y "
		"botón de descarga, y prensa/contacto.",
	"Currículum personal": "Quién eres en una frase, experiencia en línea de tiempo, habilidades, proyectos y contacto. "
		"Botón para descargar el CV (window.print con estilos de impresión cuidados).",
	"Despacho profesional": "Seriedad y claridad: áreas de trabajo, cómo es el proceso, el equipo y pedir una primera "
		"consulta. Sin jerga y sin promesas de resultados.",
	"Taller o reformas": "Servicios con fotos de trabajos, zona en la que trabaja, pedir presupuesto (formulario a WhatsApp "
		"con tipo de trabajo, dirección y fotos opcionales) y teléfono grande.",
	"Belleza y peluquería": "Servicios con duración y precio, galería de trabajos, el equipo, reservar cita y redes sociales.",
	"Turismo y guías": "Las experiencias como fichas (duración, punto de encuentro, idiomas, precio), mapa de la zona, "
		"reservar y opiniones solo si el cliente las da. Ideal en varios idiomas.",
	"Ocio y entretenimiento": "Que se note la diversión: colores vivos, la oferta (actividades, salas, planes) con horarios y "
		"precios, reservar y cumpleaños o grupos si aplica.",
	"Finanzas y seguros": "Confianza y claridad: qué ofreces, a quién, una calculadora o simulador sencillo (cuota, ahorro) "
		"con la fórmula correcta y el aviso de que es orientativo, y pedir asesoramiento. Nada de rentabilidades prometidas.",
	"Energía y placas solares": "Ahorro claro: calculadora de ahorro con placas (el visitante pone su consumo en kWh y su "
		"precio de luz; resultado orientativo y explicado), cómo es la instalación en pasos, trabajos hechos con fotos, "
		"subvenciones solo si el cliente las indica, y pedir estudio gratis.",
}

TIPOS_APP: dict[str, str] = {
	"Reservas y citas": "Colecciones: servicios (admin), huecos o disponibilidad (admin) y reservas (propios: cada uno ve "
		"las suyas, el dueño todas). Elegir día en un calendario mensual hecho a mano, ver huecos libres, reservar, "
		"cancelar. Nunca dos reservas en el mismo hueco: compruébalo antes de crear. Avisos por correo si lo pidió.",
	"Calendario y agenda": "Vista de mes, semana y día hechas a mano (CSS grid), crear eventos con hora y color, eventos "
		"que se repiten (diario, semanal, mensual), recordatorios dentro de la app, «hoy» siempre a un toque y exportar a "
		".ics para Google o Apple Calendar. Fechas con Intl.DateTimeFormat en el idioma del usuario; semana que empieza en "
		"lunes en España.",
	"Finanzas personales": "Movimientos (propios) con cantidad, categoría, fecha y nota; presupuesto por categoría al mes; "
		"resumen con saldo, gastado vs presupuesto y gráficas en SVG hechas a mano (barras por categoría, línea por mes). "
		"Importes con Intl.NumberFormat (moneda), nunca floats sumados a lo loco: guarda céntimos enteros. Exportar CSV. "
		"Es una herramienta de control: nada de consejos de inversión.",
	"Hábitos gamificados": "Hábitos (propios) con frecuencia; marcar hecho hoy con una animación que dé gusto; rachas, "
		"puntos, niveles y logros (insignias SVG) que se desbloquean; calendario de calor del año; recordatorio amable. "
		"La recompensa visual es el corazón: que marcar un hábito se sienta bien.",
	"Fitness y entrenamiento": "Rutinas y ejercicios, registrar series (peso y repeticiones), cronómetro de descanso, "
		"historial y progreso en gráficas SVG, récords personales destacados. Sin consejos médicos.",
	"Tienda y pedidos": "Productos (admin escribe, todos leen) con foto, precio en céntimos y stock; carrito en el móvil, "
		"pedido (propios) con líneas, total y estado (nuevo, preparando, enviado, entregado) que el dueño cambia desde su "
		"pantalla de pedidos. Pago con el enlace de Stripe si lo dio; si no, «pago al recoger». Restar stock al pedir.",
	"Red social o comunidad": "Perfiles, publicaciones con foto (archivos), me gusta, comentarios y seguir; muro en tiempo "
		"real (escuchar). Moderación: el dueño y los admins pueden borrar, y cualquiera puede denunciar una publicación.",
	"Gestión de equipo o tareas": "Proyectos y tareas (compartido) con responsable, fecha límite, prioridad y estado; "
		"tablero tipo kanban con columnas (mover con botones accesibles y arrastrar en ordenador), filtro «mis tareas» y "
		"tareas vencidas en rojo.",
	"Educativa o cursos": "Cursos con lecciones en orden, progreso por usuario (propios), marcar como vista, test al final "
		"de cada lección con corrección al momento y certificado de fin (página imprimible).",
	"Quiz y trivial": "Preguntas por categoría, partida con tiempo por pregunta, puntuación con racha, resultados con las "
		"respuestas correctas y ranking (compartido) de la semana. Que la IA genere preguntas nuevas si lo pidió.",
	"Diario o notas": "Entradas privadas (propios) con texto, fecha, etiquetas y foto opcional; buscador; vista calendario "
		"para ver qué días escribiste; exportar. La privacidad se dice clara: solo tú lo ves.",
	"Recetas y cocina": "Recetas con ingredientes, pasos, tiempo y raciones (que se reescalan las cantidades), favoritas, "
		"lista de la compra que se genera sola y modo cocina (letra grande, pantalla paso a paso).",
	"Viajes y planes": "Viajes con días y actividades, presupuesto compartido entre amigos (quién pagó qué y quién debe a "
		"quién), lista de equipaje y mapa con enlaces a Google Maps.",
	"Inventario y almacén": "Artículos con código, ubicación, cantidad y mínimo; entradas y salidas que quedan registradas; "
		"aviso de bajo stock; buscador rápido y exportar CSV.",
	"Clientes y presupuestos": "Clientes (CRM sencillo) con historial; presupuestos y facturas con líneas, IVA y total "
		"calculados en céntimos, numeración correlativa, estado (enviado, aceptado, pagado) y vista imprimible a PDF "
		"(window.print) con los datos del negocio.",
	"Eventos y entradas": "Eventos con aforo; apuntarse o sacar entrada (propios) con código QR generado en el navegador "
		"(SVG); el organizador ve la lista y valida entradas; aforo completo bloquea nuevas.",
	"Energía y consumo": "Lecturas de consumo (propios) en kWh con fecha; tarifa del usuario con periodos (en España "
		"punta, llano y valle con sus horas) y precios que pone él; coste por día y mes, comparativa entre meses, gráficas "
		"SVG y consejos de ahorro generales. Si hay placas solares: producción, autoconsumo y excedentes. Nunca precios de "
		"luz inventados: los pone el usuario.",
	"Salud y bienestar": "Registro de sueño, agua, ánimo o lo que pida, en un toque; tendencias en gráficas y "
		"recordatorios amables. No diagnostica ni da consejos médicos.",
	"Mascotas": "Fichas de cada mascota, vacunas y citas del veterinario con recordatorio, peso en gráfica y gastos.",
	"Encuestas y votaciones": "Crear encuestas con opciones, votar una vez por persona (compruébalo), resultados en "
		"tiempo real con barras y cerrar la votación.",
	"Marketplace de segunda mano": "Anuncios (propios) con fotos, precio, estado y zona; buscador y filtros; marcar como "
		"vendido; chat entre comprador y vendedor; denunciar anuncio.",
	"Asistente con IA": "Un chat con orq.ia.texto con un sistema pensado para la tarea del cliente, historial guardado "
		"(propios), respuestas que se pueden copiar y límites claros de uso para no gastar de más.",
	"Juego de ocio sencillo": "Un juego casual que se termina en minutos (memoria, palabras, reflejos, preguntas), "
		"puntuación, niveles y ranking. Controles táctiles grandes y sonido opcional.",
}

EXTRAS: dict[str, str] = {
	"gamific": "GAMIFICACIÓN: puntos por las acciones clave, rachas de días seguidos, niveles con nombre y logros con "
		"insignias SVG que se desbloquean con una animación y un mensaje. Una pantalla de logros y el progreso visible "
		"siempre (barra de nivel). Que recompense lo que de verdad le sirve al usuario, no clics vacíos.",
	"grafica": "GRÁFICAS: dibújalas en SVG a mano (barras, líneas, donut), con ejes y etiquetas legibles, colores de la "
		"paleta, el número exacto al tocar y una frase debajo que diga lo importante.",
	"oscuro": "MODO OSCURO: los colores en variables CSS, tema oscuro con prefers-color-scheme y un botón para cambiarlo "
		"que se recuerda (localStorage).",
	"sin conex": "SIN CONEXIÓN: service worker que guarda la app para abrirse sin internet y avisa de que está sin conexión.",
	"export": "EXPORTAR: botón para descargar los datos en CSV (separador ; y UTF-8 con BOM para que Excel lo abra bien).",
	"calculadora": "CALCULADORA O SIMULADOR: fórmula correcta, resultado que se actualiza al escribir, explicación del "
		"cálculo y aviso de que es orientativo.",
	"cuenta atr": "CUENTA ATRÁS: en vivo con app.js hasta la fecha que dé el cliente.",
	"animacion": "ANIMACIONES: una entrada orquestada memorable y detalles al interactuar; respeta prefers-reduced-motion.",
	"galer": "GALERÍA: cuadrícula con visor a pantalla completa (flechas, deslizar en el móvil, cerrar con Escape).",
	"carrito": "CARRITO: en app.js con localStorage (añadir, sumar/restar, quitar, total, vaciar), contador en la cabecera "
		"y un pedido que se manda completo por WhatsApp o correo (productos, cantidades, total, nombre y forma de entrega) o "
		"va al enlace de pago de Stripe si lo dio el cliente.",
	"blog o not": "BLOG O NOTICIAS: lista de entradas con fecha y una página por entrada cómoda de leer; escribe 2-3 de verdad.",
	"mapa": "MAPA: dirección con enlace a Google Maps (y a Apple Maps en iPhone), sin iframes pesados.",
	"preguntas frec": "PREGUNTAS FRECUENTES: con <details> accesibles y respuestas útiles basadas en lo que dio el cliente.",
}

IDIOMAS = {"español": "es", "inglés": "en", "ingles": "en", "francés": "fr", "frances": "fr", "alemán": "de", "aleman": "de",
	"italiano": "it", "portugués": "pt", "portugues": "pt", "catalán": "ca", "catalan": "ca", "euskera": "eu", "gallego": "gl"}

GENERAL = ("Piensa en las 3 mejores {que}s de esa categoría que existen y en qué las hace buenas (lo que el usuario hace "
	"en ellas a diario, qué ve primero, cómo se siente): hazla a esa altura, con lo que la categoría necesita de verdad.")


def _plano(t: str) -> str:
	return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


## Palabras sueltas que dicen el tipo aunque no salga su nombre (lo escrito a mano en «Otro…»).
ALIAS: dict[str, dict[str, tuple[str, ...]]] = {
	"web": {"Restaurante o bar": ("bar", "tapas", "cafeteria", "pizzeria", "carta", "comida"),
		"Tienda online": ("tienda", "ecommerce", "vender", "venta", "catalogo", "productos"),
		"Evento o boda": ("boda", "evento", "fiesta", "congreso", "festival"), "Despacho profesional": ("abogado", "gestoria", "asesoria", "notaria"),
		"Belleza y peluquería": ("peluqueria", "barberia", "unas", "estetica"), "Energía y placas solares": ("solar", "placas", "fotovoltaica", "electricista"),
		"Gimnasio o entrenador": ("gym", "gimnasio", "crossfit", "yoga", "pilates"), "Hotel o casa rural": ("hotel", "hostal", "alojamiento", "apartamento"),
		"Currículum personal": ("cv", "curriculum"), "Finanzas y seguros": ("seguros", "hipoteca", "prestamo", "inversion")},
	"app": {"Finanzas personales": ("gastos", "ahorro", "dinero", "presupuesto", "finanzas"), "Reservas y citas": ("citas", "reservas", "turnos", "pista"),
		"Calendario y agenda": ("calendario", "agenda", "horario"), "Hábitos gamificados": ("habitos", "rutina", "racha"),
		"Energía y consumo": ("energia", "luz", "kwh", "solar", "placas", "consumo"), "Tienda y pedidos": ("tienda", "pedidos", "delivery", "comandas"),
		"Gestión de equipo o tareas": ("tareas", "equipo", "kanban", "proyectos"), "Quiz y trivial": ("quiz", "trivial", "preguntas"),
		"Clientes y presupuestos": ("facturas", "presupuestos", "crm", "clientes"), "Juego de ocio sencillo": ("juego", "ocio", "minijuego")},
}


def tipo_de(formato: str, texto: str) -> str | None:
	"""El tipo del catálogo para una respuesta: exacto, o por palabras (para lo escrito a mano)."""
	tabla = TIPOS_APP if formato == "app" else TIPOS_WEB
	if texto in tabla:
		return texto
	fichas = _plano(texto).replace(",", " ").replace(".", " ").split()
	if not fichas:
		return None
	mejor, puntos = None, 0
	for k in tabla:
		claves = [p for p in _plano(k).replace(",", " ").split() if len(p) > 3] + list(ALIAS.get(formato, {}).get(k, ()))
		n = sum(1 for c in claves if any(f == c or (len(c) > 4 and f.startswith(c[:6])) for f in fichas))
		if n > puntos:
			mejor, puntos = k, n
	return mejor


def idiomas_de(texto: str) -> list[str]:
	t = _plano(texto)
	out: list[str] = []
	for nombre, cod in IDIOMAS.items():
		if _plano(nombre) in t and cod not in out:
			out.append(cod)
	return out


def guia(formato: str, entrevista: dict | None, idea: str = "") -> str:
	if formato not in ("web", "app"):
		return ""
	entrevista = entrevista or {}
	que = "app" if formato == "app" else "web"
	partes: list[str] = []
	tipo = str(entrevista.get("tipo") or "").strip()
	if not tipo and idea and (deduce := tipo_de(formato, idea)):
		tipo = deduce
	if tipo:
		k = tipo_de(formato, tipo)
		tabla = TIPOS_APP if formato == "app" else TIPOS_WEB
		partes.append(f"TIPO: {tipo}. " + (tabla[k] + " " if k else "") + GENERAL.format(que=que))
	extras = _plano(" ".join(str(entrevista.get(c) or "") for c in ("extras", "tipo")))
	for clave, texto in EXTRAS.items():
		if clave in extras:
			partes.append(texto)
	if any(p in extras for p in ("puntos", "ranking", "logro")) and EXTRAS["gamific"] not in partes:
		partes.append(EXTRAS["gamific"])
	idi = idiomas_de(str(entrevista.get("idiomas") or ""))
	if len(idi) > 1:
		partes.append(f"IDIOMAS: {', '.join(idi)} (el primero, el principal). TODOS los textos traducidos de verdad (no a "
			"medias), en un diccionario en app.js con data-t en cada elemento; selector de idioma visible (códigos cortos, "
			"no banderas); al entrar, el idioma del navegador si está, si no el principal; se recuerda la elección "
			"(localStorage); <html lang> cambia con el idioma; fechas, números y monedas con Intl en ese idioma.")
	elif len(idi) == 1 and idi[0] != "es":
		partes.append(f"IDIOMA: todos los textos en el idioma «{idi[0]}» y <html lang=\"{idi[0]}\".")
	if not partes:
		return ""
	return ("Oficio del encargo (lo que hace buena una " + que + " de este tipo; aplícalo con criterio, sin inventar datos "
		"del cliente):\n" + "\n".join(f"- {p}" for p in partes))
