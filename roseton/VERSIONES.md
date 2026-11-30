# Rosetón — versiones

Roguelike táctico por turnos en vidriera de catedral (30 nov 2026), hecho para demostrar que la fábrica
aguanta un juego complejo con un arte llamativo distinto a todo lo anterior. Iris, aprendiza de vidriera,
baja a una catedral cuyos monstruos de cristal han robado la luz del rosetón.

El giro: tu prisma cambia de color con CADA acción (rubí → esmeralda → zafiro). Rubí rompe esmeralda,
esmeralda rompe zafiro, zafiro rompe rubí; del mismo color el golpe rebota. Romper a un monstruo con su
color lo hace estallar en esquirlas que dañan a los de al lado y encadenan. Los monstruos anuncian sus
ataques en casillas marcadas, que también golpean a otros monstruos: se puede (y se debe) usarlos entre
sí. Un golpe que no rebota interrumpe el ataque cuerpo a cuerpo anunciado; si el combate se alarga, la
catedral tiembla y caen vidrios.

- v1 (30 nov): 4 naves (Mártires, Claustro Ahogado, Cripta de Ámbar, El Rosetón) con mapa ramificado de
  8 pisos y 3 caminos: combates, élites, taller del vidriero, capillas con 12 eventos, pila bautismal,
  relicarios y un jefe por nave con segunda fase (Obispo de Hollín, Ballena del Claustro, Faraón de
  Ámbar, Rosetón Negro). 18 monstruos con 11 tipos de ataque (golpe, tiro, cruz, fila, X, área, carga,
  salto, invocar, curar...) y rasgos (armadura, escudo frontal, espejo, revivir, dividirse, volar).
  4 élites, 30 reliquias, 3 héroes (Iris y su destello, Bruno y su campanazo, Sor Ámbar y su escudo).
  Progreso entre partidas: 12 pétalos del rosetón que se restauran con esquirlas. 10 penitencias,
  desafío diario con semilla del día, códice de monstruos y reliquias, continuar partida.
  Arte: 90 piezas en RunPod (Qwen, 0,25 $), halos limpiados; botones y paneles de vidrio emplomado
  generados en código. 5 pistas de música propias (ACE-Step) y 11 sonidos de cristal generados.
  Español, inglés y portugués.
  Equilibrio medido con un bot (mira dos jugadas por delante): sin progreso llega a la nave 1-3; con el
  rosetón completo gana 5 de cada 12 partidas.
- 30 nov (pulido final): el arte pintado se ve suavizado al reducirlo (filtro lineal con mipmaps; antes se veían dientes de sierra en los bordes). Lema de la portada con contorno.
