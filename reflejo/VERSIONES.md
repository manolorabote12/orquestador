# El Reflejo

Runner infinito con la pantalla partida por el agua: arriba el mundo, abajo su reflejo. Tocar tu mundo =
saltar; tocar el otro lado = cruzar al reflejo. Lo que bloquea un mundo no siempre está en el otro.

- v1 (21-22 nov, hecho con Claude en sesión, sin API): 5 mundos pintados con RunPod (lago, bosque anegado,
  ciudad hundida, glaciar, cielo del revés) reflejados con agua en movimiento (shader); siluetas lejanas
  por mundo; Lía dibujada por código con bufanda al viento; 15 patrones de obstáculos (roca, tronco,
  rama, muro, roca alta) en uno o dos mundos; «¡por un pelo!» y combo; potenciadores (burbuja, imán,
  eco = correr en los dos mundos, agua en calma); misiones de 3 con nivel de reflejo (multiplicador);
  mejoras (5 niveles), 7 bufandas, 15 fragmentos de historia; reto del día (semilla diaria), regalo
  diario, seguir con anuncio o con luces, luces x2 con anuncio, tienda; español, inglés y portugués;
  5 músicas con ACE-Step. Arte 0,05 $ + música ~0,05 $.
  Ambiente por mundo (pétalos, luciérnagas, chispas, nieve, estrellas fugaces), «plop» de agua al cruzar,
  destello al cambiar de mundo y pistas en pantalla las dos primeras carreras.
  Tramo «Espejo roto» al entrar en cada mundo: zigzags seguidos con estela de luces y premio si no chocas.
  Fantasma: tu mejor carrera corre contigo («tu récord») y avisa al adelantarla.
  Bot (ve el futuro 0,9 s): 6 de 6 carreras a 3000 m, ninguna muerte injusta.
- v2 (22 nov): velocidad más suave (370 + 0,22·m, tope 840).
- v3 (22 nov): obstáculos pintados por mundo (roca, tronco, pilar; RunPod con prompt de sprite aislado), peces koi que saltan de un mundo a otro, remolinos que te arrastran al reflejo (4 patrones nuevos), sonidos propios (salto, luz, choque, por un pelo). Bot 6/6 a 3000 m.
- v4 (22 nov): 5 mundos nuevos (Laguna de Coral, Lago de Otoño, Oasis Dorado, Mar de la Tormenta con rayos, Fiordo de la Aurora) con cielos y obstáculos pintados y ambiente propio; 4 corredores (Lía; Kit del zorro +25% luces; Nilo del búho, poderes +40%; Brisa del ciervo, burbuja y salto mayor); 12 logros con premio. Bot: 4/4 carreras a 7200 m (los 10 mundos).
- v4.1 (22 nov): integración: obstáculos con la luz de cada mundo, sombra de contacto y hierba en la base; bordes de todos los sprites oscurecidos y suavizados (sin halo); menús con sombra y marco.
- v4.2 (22 nov): corredores fundidos por abajo.
- v4.3 (23 nov): Lía pintada (adiós al monigote), corredores repintados (Kit, Nilo, Brisa) y dos nuevos
  (Sol: empieza con turbo; Luna: estrellas más frecuentes y el doble de largas); monedas pintadas que giran;
  iconos pintados de escudo e imán; potenciadores nuevos Turbo (velocidad x1,8 y atraviesa obstáculos) y
  Estrella (invencible, obstáculos por los aires, luces x3); pantallas altas sin corte. Pendiente (v5):
  animaciones, 30 obstáculos nuevos, capas por mundo, interfaz pintada, modos (lote reflejo_v2 a medias).
- v4.4 (23 nov): modo Contrarreloj (90 s, las luces dan tiempo y chocar lo quita, récord propio); peces
  más justos (no hacen daño a ras de agua, caja de choque ajustada, los del mismo patrón van sincronizados);
  gracia de 0,8 s al acabarse turbo/estrella; simulación del bot con «Agua en calma»; escena escalada en
  pantallas altas. Bot: 8/8 carreras a 7200 m.
- v5 (23 nov): todo pintado. 30 obstáculos nuevos (3 por mundo: seta, cofre, faro, ola, muñeco de nieve,
  carretilla...) que se alternan con las rocas; panoramas pintados de cada mundo en el horizonte, con
  parallax y su reflejo; botones de nácar y ámbar pintados; iconos pintados de turbo, estrella y eco.
  Bot: 4/4 carreras a 7200 m.
- v6 (23 nov): los 6 corredores corren de verdad (hojas de carrera de 12 fotogramas animadas con IA local);
  cámara lenta al rozar un obstáculo, anillos de luz al recoger luces y líneas de velocidad a toda marcha.
  Bot: 4/4 carreras a 7200 m.
- v7 (23 nov): un guardián gigante al final de cada mundo (garza de luz, ciervo del bosque, coloso hundido, serpiente
  de hielo, medusa cósmica, tortuga de coral, zorro de otoño, esfinge, ballena de tormenta y búho de aurora) que lanza
  orbes: salta o cruza al reflejo. Si no te toca, +luces y logro. Bot: 3 de 4 carreras a 7200 m y 10 guardianes en cada una.
- v7.1: arreglado el reflejo del agua en móviles de 1080 px (solo se veía un trozo de la mitad de abajo).
- 29 nov: los botones bajan la letra solos cuando el texto no cabe (en inglés y portugués se cortaba, p. ej.
  «Daily challen» en Luna). Pruebas automáticas pasadas: compilar, recorrer en en/pt, toques al azar y bot.
- 29 nov: la corredora un 25 % más grande (la caja de choque no cambia) y fuera el halo rosa del panel pintado.
- 29 nov (auditoría): los títulos de las ventanas ya no se montan sobre el marco (la textura del panel tenía margen transparente).
- 30 nov (pulido final): el arte pintado se ve suavizado al reducirlo (filtro lineal con mipmaps; antes se veían dientes de sierra en los bordes). Botón principal con letra blanca contorneada (el morado sobre naranja apenas se leía) y pistas de toque más visibles.
