// Ideas para empezar (6 dic): quien no sabe qué pedir pulsa una y la retoca. Por formato y, en webs y apps, por tipo
// (cuando elige «Tienda online», las ideas pasan a ser de tiendas). Escritas como las escribiría un cliente, concretas.

export const IDEAS_FORMATO: Record<string, string[]> = {
  web: [
    "Web para mi taller de reformas en Granada: trabajos hechos con fotos, cómo trabajo en 3 pasos y pedir presupuesto por WhatsApp",
    "Web de mi academia de inglés para niños: cursos por edades, horarios, el equipo y apuntarse a una clase de prueba",
    "Landing para lanzar mi app de recetas: qué hace, 3 ventajas, capturas y un botón para apuntarse a la lista de espera",
  ],
  app: [
    "App para controlar los gastos de casa: apunto cada gasto con su categoría, veo cuánto llevo este mes y me avisa si me paso del presupuesto",
    "App para que los alumnos de mi gimnasio reserven clases, vean el horario de la semana y lleven sus marcas con gráficas",
    "App de hábitos para mi familia: cada uno marca sus tareas del día, gana puntos y hay un ranking semanal con premio",
  ],
  flujo: [
    "Cuando alguien me escriba por el formulario de mi web, que me llegue un resumen por correo y le conteste dando las gracias",
    "Cada lunes, que me mande por correo un resumen de las reservas de la semana",
  ],
  cancion: [
    "Una cumbia alegre para el cumpleaños de mi madre, que se llama Carmen y siempre canta mientras cocina",
    "Una balada de piano sobre irse a vivir lejos de casa y echar de menos las cenas de los domingos",
    "Un reguetón divertido sobre un perro que se cree el jefe de la casa",
  ],
  video: [
    "Por qué los gatos tiran cosas de la mesa: ciencia explicada fácil y con humor",
    "5 errores que hacen que ahorres menos de lo que crees, para gente joven que empieza a trabajar",
    "Anuncio de 30 segundos para mi panadería: el pan saliendo del horno al amanecer y el olor que llega a la calle",
  ],
  libro: [
    "Un cuento de una tortuga que quiere ganar una carrera y aprende que lo importante es divertirse con sus amigos",
    "Un cuento para dormir de una niña que encuentra una estrella caída en su jardín y la ayuda a volver al cielo",
  ],
  comic: [
    "Una abuela jubilada descubre que su gato habla y juntos resuelven el misterio de las macetas desaparecidas del barrio",
    "Un robot de limpieza de una nave espacial es el único despierto cuando algo empieza a fallar",
  ],
  obra: [
    "Guía para empezar a correr desde cero en 8 semanas, para gente que nunca ha hecho deporte",
    "Novela corta de misterio en un pueblo de la Alpujarra: desaparece el reloj de la iglesia la noche de fiestas",
  ],
  podcast: [
    "Una charla divertida sobre los inventos que salieron por error, como el microondas o los post-it",
    "Episodio de divulgación sobre cómo funcionan las placas solares en casa y cuánto se ahorra de verdad",
  ],
  arte: [
    "Póster para el concierto de mi grupo de rock en el bar del pueblo, con una guitarra en llamas y un cielo de tormenta",
    "Lámina en acuarela de mi perro, un border collie, corriendo por un campo de girasoles",
    "Miniatura de YouTube para un vídeo de trucos de ahorro, con una hucha que explota de monedas",
  ],
};

/** Ideas por tipo de web o de app (las claves son las mismas opciones que enseña la app). */
export const IDEAS_TIPO: Record<string, string[]> = {
  "Tienda online": ["Tienda online de mis velas artesanas de soja: catálogo por aromas, carrito y pedido por WhatsApp; envíos a toda España",
    "Tienda de ropa vintage seleccionada: prendas únicas con talla y medidas, carrito y pago con mi enlace de Stripe"],
  "Restaurante o bar": ["Web de mi bar de tapas: la carta con alérgenos, el menú del día arriba, reservar por WhatsApp y cómo llegar"],
  "Evento o boda": ["Web de nuestra boda el 12 de septiembre: cuenta atrás, programa, cómo llegar, alojamiento y confirmar asistencia"],
  "Portfolio": ["Portfolio de mis fotos de bodas: galería por reportajes, quién soy, precios orientativos y contacto"],
  "Energía y placas solares": ["Web de mi empresa de instalación de placas solares: calculadora de ahorro, trabajos hechos y pedir estudio gratis"],
  "Reservas y citas": ["App para mi peluquería: los clientes eligen servicio, día y hora libre, y yo veo la agenda del día"],
  "Calendario y agenda": ["Agenda compartida de la familia: médicos, cumpleaños, actividades de los niños y recordatorios"],
  "Finanzas personales": ["App para controlar los gastos de casa con presupuesto por categoría y gráficas del mes"],
  "Hábitos gamificados": ["App de hábitos con rachas, niveles y logros: beber agua, leer 10 minutos, caminar"],
  "Energía y consumo": ["App para apuntar las lecturas del contador de luz, ver el gasto con mi tarifa y retos de ahorro con puntos"],
  "Tienda y pedidos": ["App de pedidos para mi pizzería: carta, carrito, pedido para recoger y la pantalla de cocina con los pedidos"],
  "Quiz y trivial": ["Trivial de cultura andaluza con preguntas por categorías, tiempo por pregunta y ranking semanal"],
};

export function ideasPara(formato: string, tipo?: string): string[] {
  return (tipo && IDEAS_TIPO[tipo]) || IDEAS_FORMATO[formato] || [];
}
