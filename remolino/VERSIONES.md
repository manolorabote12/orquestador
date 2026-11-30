# Remolino Dulce — versiones

Match-3 cartoon hecho como prueba real de la coherencia del arte (29 nov 2026): Canela, una zorrita
pastelera, lleva una pastelería que flota entre nubes. El giro: los caramelos caen HACIA DONDE DESLIZAS
y los nuevos entran por el lado contrario, así que cada jugada decide hacia dónde se derrumba el tablero.

- v1 (29 nov): 60 niveles en 6 islas de nubes, con formas de tablero, glaseado simple y doble, nubes
  gruñonas de uno y dos golpes, objetivos de puntos, colores, glaseado y nubes. Especiales: rayado (4 en
  raya), envuelto (L o T), remolino (5 en raya) y combinaciones entre especiales. «Remolino final» con los
  movimientos que sobran. Potenciadores (batidora y remolino), tienda, regalo diario con racha, mapa
  pintado con los niveles sobre las piedras de caramelo, Canela con 5 poses que reacciona a la partida,
  4 pistas de música propias (ACE-Step), español, inglés y portugués.
  Arte: 38 piezas en RunPod (0,30 $), 29 sacadas de una referencia con FLUX.2 klein (mismo personaje y
  mismo material en todas). Niveles calibrados con un bot: movimientos y estrellas medidos jugando
  (casi siempre ganable al principio, ~3 de cada 4 al final).
  Pruebas: compila, 350+ toques al azar sin errores, bot 11-13 de 13 niveles de prueba.
- 29 nov (auditoría): botones secundarios arreglados: se veían como una tira fina con texto casi invisible; ahora caramelo rojo con texto blanco contorneado.
- 30 nov (pulido final): el arte pintado se ve suavizado al reducirlo (filtro lineal con mipmaps; antes se veían dientes de sierra en los bordes). Caramelos reducidos con borde suave, casillas de nata con relieve, y los botones de abajo ya no se salen de la pantalla (ajuste automático de la letra).
