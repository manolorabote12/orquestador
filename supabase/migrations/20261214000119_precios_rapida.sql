-- 119 (14 dic, medido): la primera versión rápida salió en 3,5 min y 0,14 $ (web) y en 4,5 min y 0,15 $ (app), con el
-- crítico poniendo un 7 y un 6. Se bajan a 40 y 50 tuercas (margen de sobra) y la completa desde ella sube lo mismo:
-- el total sigue siendo el de la versión completa directa.
update public.pricing set credits = 40, est_cost_usd = 0.15 where kind = 'creacion_web_rapida';
update public.pricing set credits = 50, est_cost_usd = 0.16 where kind = 'creacion_app_rapida';
update public.pricing set credits = 250 where kind = 'creacion_web_completar';
update public.pricing set credits = 350 where kind = 'creacion_app_completar';
