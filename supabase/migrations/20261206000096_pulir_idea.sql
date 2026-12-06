-- Pulir la idea (6 dic): «Mejorar con IA» en cada formato comparte el cupo diario de las propuestas de Chispa
-- (ganchos_uso). Cada mejora cuesta décimas de céntimo (modelo barato): se sube el cupo para que nadie se quede corto.
update public.settings set value = greatest(value, 40),
  note = 'Propuestas de Chispa y «Mejorar con IA» (pulir-idea) por usuario y día'
 where key = 'ganchos_dia';
