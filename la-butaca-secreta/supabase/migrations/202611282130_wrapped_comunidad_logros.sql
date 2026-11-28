-- Resumen Anual de la comunidad, tercera ronda: "Que salgan las
-- insignias mas conseguidas" — la pantalla de logros solo mostraba el
-- TOTAL de insignias desbloqueadas entre todas las cuentas, sin decir
-- cuáles. Esta función cuenta, por cada logro (achievement_key,
-- supabase/achievements.sql), a cuántas cuentas distintas se lo ha
-- concedido en algún nivel — el nombre legible de cada clave se
-- resuelve en el cliente contra lib/achievements/catalog.ts
-- (familyByKey/SEASONAL_ACHIEVEMENTS/BETA_TESTER_KEY), que es donde
-- vive ese catálogo (la tabla solo guarda la clave). Pégalo en
-- Supabase → SQL Editor → New query → Run (aplica también solo al
-- hacer deploy, ver supabase/migrations/README.md).
create or replace function public.community_top_achievements(p_limit integer default 5)
returns table (achievement_key text, user_count integer)
language sql
security definer
set search_path = public
stable
as $$
  select achievement_key, count(distinct user_id)::integer as user_count
  from public.user_achievements
  group by achievement_key
  order by user_count desc, achievement_key asc
  limit p_limit;
$$;

grant execute on function public.community_top_achievements(integer)
  to anon, authenticated;
