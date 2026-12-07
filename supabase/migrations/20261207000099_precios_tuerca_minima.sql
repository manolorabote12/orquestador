-- 099 corrige la 098: el precio se calcula con la tuerca MAS BARATA que se vende, no con el pack grande.
-- La mas barata es Taller Pro anual: 139,99 EUR / 12.000 tuercas, sin IVA (21 %) ni comision de Google
-- (15 %) = 0,0082 EUR netos (settings.credit_value_eur). Regla de la economia v3: margen >= 50 % y
-- ninguna venta a perdidas, contando con el encargo mas caro medido, ~10 % de fallos (se devuelven
-- y los paga la casa) y 1 $ ~ 0,90 EUR:
--   tuercas >= coste_max_usd x 0,90 x 1,10 / (0,5 x 0,0082)  ~= coste_max_usd x 241
update public.pricing p set credits = v.credits, est_cost_usd = v.est
from (values
  ('creacion_web',         290, 1.20),
  ('creacion_app',         400, 1.70),
  ('creacion_cancion',     120, 0.50),
  ('creacion_video',       360, 1.50),
  ('creacion_libro',       320, 1.30),  -- cuento ilustrado
  ('creacion_comic',       260, 1.05),
  ('creacion_obra',        120, 0.50),  -- libro
  ('creacion_podcast',      90, 0.35),
  ('creacion_videoclip',   290, 1.20),  -- sin medir aun
  ('creacion_video_largo', 600, 2.50),  -- sin medir aun
  ('creacion_cambio',      150, 0.60)   -- cambio de web/app
) as v(kind, credits, est)
where p.kind = v.kind;
