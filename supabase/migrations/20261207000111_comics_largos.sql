-- 111 cómics largos (7 dic): grapa (24 páginas), capítulo de manga (20, de derecha a izquierda), álbum europeo (48
-- páginas grandes) y webtoon vertical. Precio según lo que cuestan de verdad (guion por tramos, una imagen y una
-- revisión por viñeta): ~0,03 $ por viñeta más el guion. La fábrica: comic/estudio_comic.py (MODOS).
insert into public.pricing (kind, label, credits, max_per_day, est_cost_usd, enabled) values
  ('creacion_comic_grapa', 'Cómic de grapa (24 páginas): PDF, imprenta, CBZ y EPUB', 850, 2, 3.4, true),
  ('creacion_comic_manga', 'Capítulo de manga (20 páginas, de derecha a izquierda)', 700, 2, 2.8, true),
  ('creacion_comic_album', 'Álbum europeo (48 páginas grandes)', 2000, 1, 8.3, true),
  ('creacion_comic_webtoon', 'Webtoon vertical para el móvil (40 a 60 viñetas)', 450, 3, 1.8, true)
on conflict (kind) do update set label = excluded.label, credits = excluded.credits, max_per_day = excluded.max_per_day,
  est_cost_usd = excluded.est_cost_usd, enabled = true;

-- queue_creacion: el tipo de cómic sale de la respuesta «largo» (las mismas opciones que la app).
do $$ declare d text; begin
  d := pg_get_functiondef('public.queue_creacion'::regproc);
  -- Ya aplicado a mano (7 dic): no repetir las líneas.
  if position('creacion_comic_grapa' in d) > 0 then return; end if;
  d := replace(d, $q$  if p_formato = 'comic' and v_largo like 'largo%' then v_kind := 'creacion_comic_largo'; end if;$q$,
    $q$  if p_formato = 'comic' and v_largo like 'largo%' then v_kind := 'creacion_comic_largo'; end if;
  if p_formato = 'comic' and v_largo like 'grapa%' then v_kind := 'creacion_comic_grapa'; end if;
  if p_formato = 'comic' and v_largo like 'manga%' then v_kind := 'creacion_comic_manga'; end if;
  if p_formato = 'comic' and (v_largo like 'álbum%' or v_largo like 'album%') then v_kind := 'creacion_comic_album'; end if;
  if p_formato = 'comic' and v_largo like 'webtoon%' then v_kind := 'creacion_comic_webtoon'; end if;$q$);
  execute d;
end $$;
