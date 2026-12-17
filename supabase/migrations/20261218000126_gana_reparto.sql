-- PlayPaga: el usuario se lleva más de cada oferta (antes 60 %). Nuestro dinero viene sobre todo de los anuncios
-- y de los juegos propios, así que podemos pagar por encima de la competencia en las ofertas de juegos.
update public.settings set value = 75, note = 'Parte de lo que paga el proveedor de ofertas que va al usuario (75 %)'
where key = 'gana_reparto_ofertas_pct';
