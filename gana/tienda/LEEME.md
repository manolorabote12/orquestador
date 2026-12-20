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
