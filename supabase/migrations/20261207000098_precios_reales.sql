-- 098 precios con margen, medidos en las dos tandas «una de cada» (6 y 7 dic 2026).
-- Regla: coste de IA <= 40 % de lo que se cobra neto. 1 tuerca ~ 1,3 centimos netos (pack grande,
-- tras el 15 % de Google), asi que tuercas ~ coste maximo medido en $ x 180.
-- est_cost_usd = el coste maximo medido de un encargo bien terminado (el guardian lo usa para la cola).
-- No cambia "enabled": cada formato se abre a mano cuando se decida.
update public.pricing p set credits = v.credits, est_cost_usd = v.est
from (values
  ('creacion_web',         220, 1.20),
  ('creacion_app',         300, 1.70),
  ('creacion_cancion',      90, 0.50),
  ('creacion_video',       270, 1.50),
  ('creacion_libro',       240, 1.30),  -- cuento ilustrado
  ('creacion_comic',       190, 1.05),
  ('creacion_obra',         90, 0.50),  -- libro (guia, novela corta)
  ('creacion_podcast',      60, 0.35),
  ('creacion_videoclip',   220, 1.20),  -- sin medir aun: por su estimacion
  ('creacion_video_largo', 450, 2.50),  -- sin medir aun: por su estimacion
  ('creacion_cambio',      110, 0.60)   -- cambio de web/app (los de medios cobran lo de crear)
) as v(kind, credits, est)
where p.kind = v.kind;
