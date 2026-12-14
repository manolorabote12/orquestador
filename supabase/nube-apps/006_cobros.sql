-- Cobros en las apps (14 dic): el creador conecta SU cuenta de Stripe (un enlace de pago y el secreto de un webhook) y
-- sus usuarios pasan a «pro» al pagar. El dinero va directo a su Stripe; la Nube solo escucha el aviso de Stripe
-- (nube-pago), comprueba la firma con el secreto de esa app y marca el plan del usuario.

alter table public.nube_apps add column if not exists cobro_enlace text
  check (cobro_enlace is null or cobro_enlace ~ '^https://(buy\.stripe\.com|checkout\.stripe\.com)/');
alter table public.nube_apps add column if not exists cobro_secreto text
  check (cobro_secreto is null or cobro_secreto ~ '^whsec_[A-Za-z0-9]{16,120}$');
alter table public.nube_miembros add column if not exists stripe_cliente text;
create index if not exists nube_miembros_stripe on public.nube_miembros (app_id, stripe_cliente) where stripe_cliente is not null;

-- Lo único que la app necesita saber en el navegador: si cobra y con qué enlace (nunca el secreto).
create or replace function public.nube_cobro(p_app uuid)
returns text
language sql stable security definer set search_path = public as $$
  select cobro_enlace from public.nube_apps where id = p_app;
$$;
revoke all on function public.nube_cobro(uuid) from public;
grant execute on function public.nube_cobro(uuid) to anon, authenticated;
