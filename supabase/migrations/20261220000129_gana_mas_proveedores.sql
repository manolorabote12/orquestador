-- PlayPaga: 9 redes más de ofertas y encuestas (apagadas hasta tener su clave). Todas con el esquema «token»:
-- en el panel de cada red se pega nuestra URL con sus marcadores (ver claude/PLAYPAGA-PROVEEDORES.md).
insert into public.gana_proveedores (id, nombre, tipo, esquema, activo, orden, params) values
  ('lootably', 'Lootably', 'ofertas', 'token', false, 70, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('timewall', 'Timewall', 'ofertas', 'token', false, 80, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('mmwall', 'MM Wall', 'ofertas', 'token', false, 90, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('adgate', 'AdGate Media', 'ofertas', 'token', false, 100, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('notik', 'Notik', 'ofertas', 'token', false, 110, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('revlum', 'Revlum', 'ofertas', 'token', false, 120, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('mychips', 'MyChips', 'ofertas', 'token', false, 130, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('inbrain', 'inBrain', 'encuestas', 'token', false, 140, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}'),
  ('theoremreach', 'TheoremReach', 'encuestas', 'token', false, 150, '{"importe": "usd", "unidad": "usd", "pago_usd": "usd", "titulo": "oferta", "estado": "cb", "anulada": ["1", "true", "chargeback", "reversed", "-1"]}')
on conflict (id) do nothing;
