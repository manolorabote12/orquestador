-- 100 se abren al publico todas las creaciones (7 dic 2026, decision de Daniel), con los precios de la 099.
update public.pricing set enabled = true where kind like 'creacion\_%';
