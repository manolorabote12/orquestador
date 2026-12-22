# Ficha de Google Play de PlayPaga

Todo sale de la demo con `npm run build:demo && python3 tienda/capturas.py`.

- `ficha.json`: título, descripción corta y larga (es-ES y en-US), categoría y etiquetas.
- `capturas/01.png … 08.png`: capturas de teléfono 1080x1920 con titular.
- `destacado.png`: gráfico destacado 1024x500. `icono-512.png`: icono.

## Lo que hay que marcar en Play Console
- **Categoría:** Entretenimiento. **Contiene anuncios:** sí. **Compras en la app:** no.
- **Público objetivo:** mayores de 18 (es una app de recompensas con dinero real).
- **Seguridad de los datos:** correo (cuenta), identificador del dispositivo (antifraude), identificador de publicidad (AdMob),
  historial de recompensas y destino de cobro (PayPal o IBAN). No se venden datos. Todo se cifra en tránsito y se puede borrar la cuenta.
- **Política de recompensas:** ratio fijo y visible (1.000 monedas = 1 €), sin premios al azar, sin pagar por reseñas.

## Antes de subir
- Los cobros tienen que estar abiertos (`gana_retiros_activos = 1`) y con un método de pago real conectado:
  la ficha dice «Cobra desde 1 €».
- AdMob propio de PlayPaga (variables `PP_ADMOB_APP_ID`, `PP_ADMOB_PREMIO`, `PP_ADMOB_INTERSTICIAL`).

## Páginas legales (Play Console las pide)
Se publican con el workflow **web** en GitHub Pages (`ORQ_WEB`):
- Política de privacidad: `ORQ_WEB/playpaga-privacidad.html`
- Términos: `ORQ_WEB/playpaga-terminos.html`
- Reglas del programa de premios: `ORQ_WEB/playpaga-reglas.html`
- Borrar la cuenta (Play → Seguridad de los datos → «URL para eliminar la cuenta»): `ORQ_WEB/playpaga-borrar-cuenta.html`

En la app: Tú → enlaces legales y «Borrar mi cuenta» (no deja con un cobro en curso; los cobros
pagados se archivan sin datos personales, migración 132). Revisa los textos antes de publicar.

## Prueba cerrada (cuentas personales nuevas)
Las cuentas personales de desarrollador creadas después del 13-11-2023 necesitan una prueba cerrada
con al menos 12 probadores apuntados 14 días seguidos antes de pedir producción.

## Tu panel (cobros, reclamaciones, tramposos)
`ORQ_WEB/playpaga-panel.html`. Antes, una vez, en el SQL de Supabase:
`insert into gana_admins values ('tu-correo@ejemplo.com');`
- **Cobros**: cada uno con su riesgo (verde/amarillo/rojo), de dónde salen las monedas (ofertas o
  juego), señales y antigüedad. «Pagado» pide la referencia del pago; «Rechazar» devuelve las
  monedas; «Fraude» no las devuelve y bloquea la cuenta.
- **Reclamaciones** de ofertas que no llegaron: enviarla al proveedor, pagarla (con monedas) o rechazarla.
- **Sospechosos**: emulador, navegador automatizado, varias cuentas en el mismo móvil; bloquear/desbloquear.
- **Resumen**: pendiente de pagar, pagado este mes, activos, monedas dadas, saldo vivo y ofertas (USD del proveedor frente a lo repartido).
