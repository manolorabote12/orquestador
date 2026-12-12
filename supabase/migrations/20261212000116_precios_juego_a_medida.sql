-- 116 (12 dic): precios del juego a medida medidos con el sistema nuevo. La prueba rápida cuesta ~0,45-0,50 $ (120, el
-- regalo de bienvenida da para una); el completo trabaja con un tope de 3 $ (750); pasar una prueba a completo descuenta
-- lo ya pagado (630); un cambio con palabras llega a 0,60 $ (150).
update public.pricing set credits = 750, est_cost_usd = 3.00 where kind = 'game_libre';
update public.pricing set credits = 630, est_cost_usd = 3.00 where kind = 'game_completar';
update public.pricing set credits = 150, est_cost_usd = 0.60 where kind = 'game_cambio_libre';
update public.pricing set credits = 120, est_cost_usd = 0.50 where kind = 'game_rapido';
