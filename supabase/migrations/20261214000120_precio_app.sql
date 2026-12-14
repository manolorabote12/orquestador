-- 120 (14 dic, medido): una app completa sale ahora por ~1,20 $ en unos 12 minutos (rápida 0,15 $ + completar 1,04 $),
-- antes 3,43 $ y 39 min. Se baja de 400 a 300 tuercas; pasar de la rápida (50) a la completa cuesta la diferencia (250).
update public.pricing set credits = 300, est_cost_usd = 1.20 where kind = 'creacion_app';
update public.pricing set credits = 250, est_cost_usd = 1.05 where kind = 'creacion_app_completar';
