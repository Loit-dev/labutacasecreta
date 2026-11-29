-- "Estas paginas tardan mucho en cargar" (Resumen Anual de la
-- comunidad, /resumen-comunidad): las funciones community_* (y, con el
-- mismo problema, my_year_rank/title_watch_counts) filtran con
-- `extract(year from seen_at) = p_year`. Envolver la columna en
-- extract() la hace NO sargable: Postgres no puede usar un índice
-- normal sobre seen_at para esa condición y tiene que recorrer la
-- tabla `watched` ENTERA (de TODAS las cuentas) en cada una de esas
-- consultas — y /resumen-comunidad dispara 8 de golpe, en cada visita,
-- sin caché (la caché de la respuesta se añade aparte, en el código:
-- ver lib/supabase/communityWrapped.ts). Esta migración:
-- 1. Añade un índice normal sobre seen_at.
-- 2. Reescribe el filtro de año como un rango (seen_at >= ... and
--    seen_at < ...), que sí puede usar ese índice — mismo resultado,
--    nada cambia para quien llama a estas funciones.
-- `make_timestamptz(..., 'UTC')` fija explícitamente UTC en vez de
-- depender del timezone de la sesión (que `extract` sí usa): coincide
-- con el resto del archivo, que ya trata seen_at como UTC en otros
-- sitios (p. ej. community_peak_day, "seen_at at time zone 'utc'").

create index if not exists watched_seen_at_idx on public.watched (seen_at);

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
  where seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC');
$$;

create or replace function public.community_top_genres(p_year integer)
returns table (name text, cnt integer)
language sql
security definer
set search_path = public
stable
as $$
  select g.genre as name, count(*)::integer as cnt
  from public.watched w, unnest(w.genres) as g(genre)
  where w.seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and w.seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by g.genre
  order by cnt desc, name asc;
$$;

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
  where seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by seen_date
  order by cnt desc, seen_date desc
  limit 1;
$$;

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
    (array_agg(w.title order by w.title))[1] as title,
    (array_agg(w.poster_url) filter (where w.poster_url is not null))[1] as poster_url,
    count(distinct w.user_id)::integer as watcher_count
  from public.watched w
  where w.seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and w.seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by w.tmdb_id, w.media_type
  order by watcher_count desc
  limit 1;
$$;

create or replace function public.community_top_titles(
  p_year integer,
  p_limit integer default 50
)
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
    (array_agg(w.title order by w.seen_at desc))[1] as title,
    (array_agg(w.poster_url order by w.seen_at desc))[1] as poster_url,
    count(distinct w.user_id)::integer as watcher_count
  from public.watched w
  where w.seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and w.seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by w.tmdb_id, w.media_type
  order by watcher_count desc, title asc
  limit p_limit;
$$;

create or replace function public.community_title_ratings(p_year integer)
returns table (
  tmdb_id bigint,
  media_type text,
  title text,
  poster_url text,
  avg_rating numeric,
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
    (array_agg(w.title order by w.seen_at desc))[1] as title,
    (array_agg(w.poster_url order by w.seen_at desc))[1] as poster_url,
    round(avg(w.rating) filter (where w.rating is not null), 2) as avg_rating,
    count(distinct w.user_id)::integer as watcher_count
  from public.watched w
  where w.seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and w.seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by w.tmdb_id, w.media_type
  having avg(w.rating) filter (where w.rating is not null) is not null
  order by avg(w.rating) filter (where w.rating is not null) desc, watcher_count asc
  limit 100;
$$;

create or replace function public.community_monthly_counts(p_year integer)
returns table (month smallint, cnt integer)
language sql
security definer
set search_path = public
stable
as $$
  select extract(month from seen_at)::smallint as month, count(*)::integer as cnt
  from public.watched
  where seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by month
  order by month;
$$;

create or replace function public.community_longest_streak(p_year integer)
returns integer
language sql
security definer
set search_path = public
stable
as $$
  with days as (
    select distinct seen_at::date as d
    from public.watched
    where seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
      and seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  ),
  grouped as (
    select d, d - (row_number() over (order by d))::integer as grp
    from days
  )
  select coalesce(max(cnt), 0)::integer
  from (
    select count(*) as cnt from grouped group by grp
  ) streaks;
$$;

-- Mismo problema (full scan no sargable), fuera de la familia
-- community_*: title_watch_counts se usa tanto desde El Canon de la
-- comunidad como desde "Trendy y joya oculta" de cada cuenta
-- (hooks/useWrappedTrendy.ts), y my_year_rank desde el Resumen
-- personal — ambas sobre la misma tabla `watched`.
create or replace function public.title_watch_counts(
  p_tmdb_ids integer[],
  p_media_types text[],
  p_year integer
)
returns table (
  tmdb_id integer,
  media_type text,
  watcher_count integer
)
language sql
security definer
set search_path = public
stable
as $$
  select
    pairs.tmdb_id,
    pairs.media_type,
    count(distinct w.user_id)::integer as watcher_count
  from unnest(p_tmdb_ids, p_media_types) as pairs(tmdb_id, media_type)
  left join public.watched w
    on w.tmdb_id = pairs.tmdb_id
    and w.media_type = pairs.media_type
    and w.seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
    and w.seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
  group by pairs.tmdb_id, pairs.media_type;
$$;

create or replace function public.my_year_rank(p_year integer)
returns table (
  mine integer,
  percentile integer,
  total_users integer
)
language sql
security definer
set search_path = public
stable
as $$
  with counts as (
    select user_id, count(*) as n
    from public.watched
    where seen_at >= make_timestamptz(p_year, 1, 1, 0, 0, 0, 'UTC')
      and seen_at < make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'UTC')
    group by user_id
  ),
  me as (
    select coalesce(
      (select n from counts where user_id = auth.uid()),
      0
    ) as n
  )
  select
    me.n as mine,
    case
      when (select count(*) from counts) = 0 then 0
      else (
        100 * (select count(*) from counts where n <= me.n)
        / (select count(*) from counts)
      )
    end as percentile,
    (select count(*) from counts) as total_users
  from me;
$$;
