-- Resumen Anual de la comunidad, segunda ronda: el usuario pidió (a)
-- el género como gráfico de línea con TODOS los géneros (no solo los
-- 5 primeros) y (b) el resto de tarjetas del Resumen personal (El
-- Canon, repetiste/descubriste, cifras con histograma mensual y
-- racha) con datos de toda la comunidad. Pégalo en Supabase → SQL
-- Editor → New query → Run (aplica también solo al hacer deploy,
-- ver supabase/migrations/README.md).

-- "community_top_genres" ya existía (202611281930_wrapped_comunidad.sql)
-- con "limit 5": para el gráfico de montaña hacen falta TODOS los
-- géneros, así que se reemplaza sin el límite (create or replace
-- sobre la misma función, no una nueva).
create or replace function public.community_top_genres(p_year integer)
returns table (name text, cnt integer)
language sql
security definer
set search_path = public
stable
as $$
  select g.genre as name, count(*)::integer as cnt
  from public.watched w, unnest(w.genres) as g(genre)
  where extract(year from w.seen_at) = p_year
  group by g.genre
  order by cnt desc, name asc;
$$;

-- Top N títulos más vistos por la comunidad este año (no solo el
-- primero, como community_top_title): base para el "repetiste con
-- ellos" agregado — el reparto (actor/director) se calcula en el
-- cliente sobre estos títulos vía /api/credits (hooks/
-- useWrappedCastHighlights.ts), que ya limita a 50 títulos y 5 a la
-- vez por el límite de 60 peticiones/min de esa ruta.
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
  where extract(year from w.seen_at) = p_year
  group by w.tmdb_id, w.media_type
  order by watcher_count desc, title asc
  limit p_limit;
$$;

grant execute on function public.community_top_titles(integer, integer)
  to anon, authenticated;

-- Candidatos a "joya oculta" de la comunidad: mejor valorada en media
-- entre quienes la vieron, poco vista en general. Se acota a 100 filas
-- (las mejor valoradas primero) para no mandar al cliente cada título
-- distinto que se haya visto en el año; lib/wrappedExtras.ts
-- (pickTrendyAndHiddenGem, MIN_HIDDEN_GEM_RATING = 4) hace la
-- selección final exacta sobre estas filas, igual que en el Resumen
-- personal — misma lógica, no una regla nueva y distinta.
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
  where extract(year from w.seen_at) = p_year
  group by w.tmdb_id, w.media_type
  having avg(w.rating) filter (where w.rating is not null) is not null
  order by avg(w.rating) filter (where w.rating is not null) desc, watcher_count asc
  limit 100;
$$;

grant execute on function public.community_title_ratings(integer)
  to anon, authenticated;

-- Histograma mensual de toda la comunidad (equivalente agregado del
-- histograma del Resumen personal).
create or replace function public.community_monthly_counts(p_year integer)
returns table (month smallint, cnt integer)
language sql
security definer
set search_path = public
stable
as $$
  select extract(month from seen_at)::smallint as month, count(*)::integer as cnt
  from public.watched
  where extract(year from seen_at) = p_year
  group by month
  order by month;
$$;

grant execute on function public.community_monthly_counts(integer)
  to anon, authenticated;

-- Racha más larga de la comunidad: no por cuenta (no tiene un
-- equivalente agregado con sentido, cada cuenta tiene la suya), sino
-- días CONSECUTIVOS en los que alguien de la comunidad marcó algo
-- como visto — mismo concepto de "racha" que longestStreakOf
-- (lib/wrapped.ts) pero sobre los días con actividad de cualquier
-- cuenta en vez de una sola.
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
    where extract(year from seen_at) = p_year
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

grant execute on function public.community_longest_streak(integer)
  to anon, authenticated;

-- El Canon (data/canon/canon250.ts) no guarda tmdb_id de forma
-- estática: se resuelve en el cliente vía /api/canon (cacheado 24h) y
-- esa lista de ids ya resueltos se le pasa a title_watch_counts (ya
-- existía, supabase/resumen.sql) para contar cuántas cuentas distintas
-- ha visto cada título del Canon este año — "las más vistas de esa
-- lista", tal cual pidió el usuario. Esa función solo devuelve cifras
-- agregadas (ya era security definer), así que ampliar su grant a
-- "anon" es seguro: /resumen-comunidad no tiene login, a diferencia de
-- hooks/useWrappedTrendy.ts (el otro sitio donde se usa), que sigue
-- funcionando igual para cuentas autenticadas.
grant execute on function public.title_watch_counts(integer[], text[], integer)
  to anon;
