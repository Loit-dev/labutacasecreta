-- Resumen Anual de la comunidad ("wrapped" global, con datos de
-- TODOS los usuarios juntos, no solo del que lo mira): página pública
-- (/resumen-comunidad, sin login), a la que ahora enlaza el ticket de
-- la portada (components/conversation/WrappedTicket.tsx). Mismo
-- patrón de seguridad que my_month_rank/my_year_rank (supabase/
-- resumen.sql): funciones security definer que SOLO devuelven cifras
-- agregadas (totales, conteos, máximos) — nunca una fila por usuario,
-- nunca un user_id. Al ser pública (sin auth.uid() de por medio),
-- se concede ejecución también a `anon`, no solo a `authenticated`.

-- ─────────────────────────────────────────────────────────────────
-- Totales del año: títulos vistos por toda la comunidad, cuántas
-- cuentas distintas vieron algo ese año, y el reparto pelis/series
-- (para el mismo cálculo de "horas aprox." que ya hace lib/wrapped.ts
-- en el cliente: AVG_MOVIE_MINUTES/AVG_SERIES_HOURS).
-- ─────────────────────────────────────────────────────────────────

create or replace function public.community_year_stats(p_year integer)
returns table (
  total_watched integer,
  total_users integer,
  movie_count integer,
  series_count integer
)
language sql
security definer
set search_path = public
stable
as $$
  select
    count(*)::integer as total_watched,
    count(distinct user_id)::integer as total_users,
    count(*) filter (where media_type = 'movie')::integer as movie_count,
    count(*) filter (where media_type = 'tv')::integer as series_count
  from public.watched
  where extract(year from seen_at) = p_year;
$$;

grant execute on function public.community_year_stats(integer) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────
-- Top géneros del año, sumando las etiquetas de género (text[]) de
-- TODOS los títulos vistos por TODOS los usuarios. Igual que
-- buildSummary (lib/summary.ts) hace por cuenta, pero sin agrupar por
-- user_id: cada fila cuenta una vez por cada género que tiene.
-- ─────────────────────────────────────────────────────────────────

create or replace function public.community_top_genres(p_year integer)
returns table (
  name text,
  cnt integer
)
language sql
security definer
set search_path = public
stable
as $$
  select
    g.genre as name,
    count(*)::integer as cnt
  from public.watched w,
    unnest(w.genres) as g(genre)
  where extract(year from w.seen_at) = p_year
  group by g.genre
  order by cnt desc, name asc
  limit 5;
$$;

grant execute on function public.community_top_genres(integer) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────
-- Día pico de la comunidad: la fecha (no franja horaria exacta, solo
-- el día) con más títulos marcados como vistos entre todas las
-- cuentas ese año.
-- ─────────────────────────────────────────────────────────────────

create or replace function public.community_peak_day(p_year integer)
returns table (
  seen_date date,
  cnt integer
)
language sql
security definer
set search_path = public
stable
as $$
  select
    (seen_at at time zone 'utc')::date as seen_date,
    count(*)::integer as cnt
  from public.watched
  where extract(year from seen_at) = p_year
  group by seen_date
  order by cnt desc, seen_date desc
  limit 1;
$$;

grant execute on function public.community_peak_day(integer) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────
-- El título que más cuentas DISTINTAS marcaron como visto ese año
-- (lo más visto de la comunidad) — mismo recuento que
-- title_watch_counts, pero buscando el máximo entre TODOS los
-- títulos en vez de solo entre los que pasa un usuario concreto.
-- ─────────────────────────────────────────────────────────────────

create or replace function public.community_top_title(p_year integer)
returns table (
  tmdb_id bigint,
  media_type text,
  title text,
  poster_url text,
  watcher_count integer
)
language sql
security definer
set search_path = public
stable
as $$
  select
    w.tmdb_id,
    w.media_type,
    -- Mismo tmdb_id/media_type puede guardarse con título o póster
    -- ligeramente distintos entre cuentas (ediciones, cambios en TMDb
    -- con el tiempo): se queda el más repetido de cada uno.
    (array_agg(w.title order by w.title))[1] as title,
    (array_agg(w.poster_url) filter (where w.poster_url is not null))[1] as poster_url,
    count(distinct w.user_id)::integer as watcher_count
  from public.watched w
  where extract(year from w.seen_at) = p_year
  group by w.tmdb_id, w.media_type
  order by watcher_count desc
  limit 1;
$$;

grant execute on function public.community_top_title(integer) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────────
-- Insignias desbloqueadas de siempre, sumando TODAS las cuentas (no
-- solo las de este año: mismo criterio "de siempre" que
-- achievementsTotalUnlocked en el Resumen personal).
-- ─────────────────────────────────────────────────────────────────

create or replace function public.community_achievements_total()
returns integer
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::integer from public.user_achievements;
$$;

grant execute on function public.community_achievements_total() to anon, authenticated;
