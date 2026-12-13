-- Chispa recuerda (13 dic, «tipo Muse»): lo que el usuario le ha contado que le importa (metas, gustos, su cuenta de
-- Google Play...), la conversación (para seguirla en cualquier móvil) y la misión en curso: un objetivo grande partido
-- en pasos («súbelo y consígueme probadores») que Chispa va acompañando. Solo la toca la función «ayuda» (servicio);
-- el usuario la ve y la borra desde el panel de Chispa («Olvidar lo que sabes de mí»). Se borra con la cuenta.
create table if not exists public.chispa_memoria (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  notas      jsonb not null default '[]'::jsonb,
  charla     jsonb not null default '[]'::jsonb,
  mision     jsonb,
  updated_at timestamptz not null default now()
);
alter table public.chispa_memoria enable row level security;
revoke all on public.chispa_memoria from anon, authenticated;
