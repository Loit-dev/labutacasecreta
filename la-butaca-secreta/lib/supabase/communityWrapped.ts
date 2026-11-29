import { supabaseRpc } from "./rest";
import type { GenreShare } from "@/lib/wrapped";
import { resolveCanon } from "@/lib/canonServer";
import {
  pickTrendyAndHiddenGem,
  type HiddenGemPick,
  type TitleWithCount,
} from "@/lib/wrappedExtras";
import {
  ALL_FAMILIES,
  BETA_TESTER_KEY,
  SEASONAL_ACHIEVEMENTS,
} from "@/lib/achievements/catalog";

// Mismas medias que lib/wrapped.ts (AVG_MOVIE_MINUTES/AVG_SERIES_HOURS):
// ninguna fila de `watched` guarda la duración real, así que las
// "horas aprox." de la comunidad usan la misma estimación orientativa
// que el Resumen personal, solo que sumada entre todas las cuentas.
const AVG_MOVIE_MINUTES = 110;
const AVG_SERIES_HOURS = 8;

// Nombres de mes cortos para el histograma: lib/wrapped.ts tiene los
// suyos (MONTH_NAMES) pero no los exporta (son un detalle interno de
// ese módulo), así que aquí van los propios en vez de tocar ese
// archivo solo para añadir un export.
const MONTH_SHORT_NAMES = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

// Segundos que se reutiliza la respuesta antes de volver a pedirla a
// Supabase (igual patrón que FEED_REVALIDATE en lib/lists/server.ts):
// /resumen-comunidad es pública, sin login, y agrega TODA la tabla
// `watched` en 8 consultas distintas — sin caché, cada visita (de
// cualquiera, moviéndose entre diapositivas o no) disparaba esas 8
// consultas en vivo desde el navegador. Estas cifras no necesitan ser
// al segundo: 10 minutos de margen es invisible para quien mira "el
// año de toda la comunidad" y evita recalcularlas en cada visita.
export const COMMUNITY_WRAPPED_REVALIDATE = 600;

export type CommunityTopTitle = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterUrl?: string;
  watcherCount: number;
};

export type CommunityPeakDay = { date: string; count: number };

/** "Las insignias más conseguidas": un logro (de cualquier nivel) y a cuántas cuentas distintas se lo ha concedido. */
export type CommunityTopAchievement = { name: string; userCount: number };

/**
 * achievement_key (lo único que guarda user_achievements) → nombre
 * legible, resuelto contra el mismo catálogo que usa el resto de la
 * web (lib/achievements/catalog.ts): familias generales/de género,
 * las 3 estacionales y el especial "Beta tester". Si algún día se
 * borra una clave del catálogo pero queda una fila antigua en la
 * tabla, se muestra la propia clave en vez de romper la pantalla.
 */
function achievementName(key: string): string {
  if (key === BETA_TESTER_KEY) return "Beta tester";

  return (
    ALL_FAMILIES.find((f) => f.key === key)?.name ??
    SEASONAL_ACHIEVEMENTS.find((s) => s.key === key)?.name ??
    key
  );
}

export type CommunityMonthCount = {
  monthIndex: number;
  label: string;
  count: number;
};

/** Título de El Canon (data/canon/canon250.ts) más visto por la comunidad este año — "las más vistas de esa lista", a petición explícita del usuario. */
export type CommunityCanonPick = {
  tmdbId: number;
  title: string;
  posterUrl?: string;
  watcherCount: number;
};

export type CommunityWrappedStats = {
  year: number;
  totalWatched: number;
  totalUsers: number;
  movieCount: number;
  seriesCount: number;
  approxHours: number;
  /** TODOS los géneros con al menos un visionado este año, de más a menos (sin tope: community_top_genres ya no recorta a 5) — el gráfico de montaña (CommunityWrappedScreen.tsx) los usa todos; las tarjetas que solo quieren el top 3 simplemente hacen .slice(0, 3). */
  topGenres: GenreShare[];
  peakDay?: CommunityPeakDay;
  topTitle?: CommunityTopTitle;
  achievementsTotalUnlocked: number;
  /** Top 5 insignias más conseguidas, de más a menos cuentas. */
  topAchievements: CommunityTopAchievement[];
  monthlyCounts: CommunityMonthCount[];
  longestStreak: number;
  /** Mejor valorada entre las poco vistas, igual que el Resumen personal (lib/wrappedExtras.ts, MIN_HIDDEN_GEM_RATING). */
  hiddenGem?: HiddenGemPick;
  /** Hasta 50 títulos más vistos por la comunidad este año, para agregar actor/director en el cliente (hooks/useWrappedCastHighlights.ts) sin disparar /api/credits por cada título distinto que exista. */
  topTitlesForCast: { tmdbId: number; mediaType: "movie" | "tv"; title: string }[];
};

/**
 * Resumen Anual de TODA la comunidad (no el de una cuenta): se llama
 * desde app/api/resumen-comunidad/route.ts (cacheado, ver
 * COMMUNITY_WRAPPED_REVALIDATE más arriba), nunca directamente desde
 * el navegador. Cada pieza viene de una función de supabase/migrations/
 * 202611281930_wrapped_comunidad.sql que solo agrega cifras (nunca
 * filas por usuario) — mismo patrón de seguridad que
 * fetchMonthRank/fetchYearRank. `null` si no hay supabase configurado,
 * si la migración aún no se ha aplicado, o si no hay ningún dato ese
 * año: la página lo trata como "todavía no hay nada que resumir",
 * igual que el Resumen personal.
 */
export async function fetchCommunityWrappedStats(
  year: number
): Promise<CommunityWrappedStats | null> {
  try {
    const [
      totalsRows,
      genresRows,
      peakRows,
      topTitleRows,
      achievementsTotal,
      monthlyRows,
      streak,
      ratingsRows,
      topTitlesRows,
      topAchievementsRows,
    ] = await Promise.all([
      supabaseRpc<
        {
          total_watched: number;
          total_users: number;
          movie_count: number;
          series_count: number;
        }[]
      >("community_year_stats", { p_year: year }, COMMUNITY_WRAPPED_REVALIDATE),
      supabaseRpc<{ name: string; cnt: number }[]>(
        "community_top_genres",
        { p_year: year },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<{ seen_date: string; cnt: number }[]>(
        "community_peak_day",
        { p_year: year },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<
        {
          tmdb_id: number;
          media_type: "movie" | "tv";
          title: string;
          poster_url: string | null;
          watcher_count: number;
        }[]
      >("community_top_title", { p_year: year }, COMMUNITY_WRAPPED_REVALIDATE),
      // Función escalar (returns integer), no una tabla: PostgREST
      // (y por tanto supabaseRpc) devuelve el número suelto, sin
      // envolverlo en una fila — igual que community_longest_streak
      // más abajo.
      supabaseRpc<number>(
        "community_achievements_total",
        {},
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<{ month: number; cnt: number }[]>(
        "community_monthly_counts",
        { p_year: year },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<number>(
        "community_longest_streak",
        { p_year: year },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<
        {
          tmdb_id: number;
          media_type: "movie" | "tv";
          title: string;
          poster_url: string | null;
          avg_rating: number;
          watcher_count: number;
        }[]
      >("community_title_ratings", { p_year: year }, COMMUNITY_WRAPPED_REVALIDATE),
      supabaseRpc<
        { tmdb_id: number; media_type: "movie" | "tv"; title: string }[]
      >(
        "community_top_titles",
        { p_year: year, p_limit: 50 },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
      supabaseRpc<{ achievement_key: string; user_count: number }[]>(
        "community_top_achievements",
        { p_limit: 5 },
        COMMUNITY_WRAPPED_REVALIDATE
      ),
    ]);

    const totals = totalsRows?.[0];

    if (!totals || totals.total_watched === 0) return null;

    const genreRows = genresRows ?? [];
    const genreTotal = genreRows.reduce((sum, g) => sum + g.cnt, 0);

    const topGenres: GenreShare[] = genreRows.map((g) => ({
      name: g.name,
      count: g.cnt,
      percent:
        genreTotal > 0 ? Math.round((g.cnt / genreTotal) * 100) : 0,
    }));

    const peak = peakRows?.[0];
    const topTitleRow = topTitleRows?.[0];

    const approxHours = Math.round(
      (totals.movie_count * AVG_MOVIE_MINUTES) / 60 +
        totals.series_count * AVG_SERIES_HOURS
    );

    const monthlyRowsData = monthlyRows ?? [];
    const monthlyByIndex = new Map(
      monthlyRowsData.map((r) => [r.month - 1, r.cnt])
    );

    const monthlyCounts: CommunityMonthCount[] = MONTH_SHORT_NAMES.map(
      (label, monthIndex) => ({
        monthIndex,
        label,
        count: monthlyByIndex.get(monthIndex) ?? 0,
      })
    );

    const ratingCandidates: TitleWithCount[] = (ratingsRows ?? []).map(
      (r) => ({
        tmdbId: r.tmdb_id,
        mediaType: r.media_type,
        title: r.title,
        posterUrl: r.poster_url ?? undefined,
        rating: r.avg_rating,
        watcherCount: r.watcher_count,
      })
    );

    // Solo la joya oculta: lo "más trendy" ya lo cubre community_top_title
    // (el más visto de toda la comunidad), así que de
    // pickTrendyAndHiddenGem solo hace falta la otra mitad.
    const { hiddenGem } = pickTrendyAndHiddenGem(ratingCandidates);

    const topTitlesForCast = (topTitlesRows ?? []).map((r) => ({
      tmdbId: r.tmdb_id,
      mediaType: r.media_type,
      title: r.title,
    }));

    return {
      year,
      totalWatched: totals.total_watched,
      totalUsers: totals.total_users,
      movieCount: totals.movie_count,
      seriesCount: totals.series_count,
      approxHours,
      topGenres,
      peakDay: peak ? { date: peak.seen_date, count: peak.cnt } : undefined,
      topTitle: topTitleRow
        ? {
            tmdbId: topTitleRow.tmdb_id,
            mediaType: topTitleRow.media_type,
            title: topTitleRow.title,
            posterUrl: topTitleRow.poster_url ?? undefined,
            watcherCount: topTitleRow.watcher_count,
          }
        : undefined,
      achievementsTotalUnlocked:
        typeof achievementsTotal === "number" ? achievementsTotal : 0,
      topAchievements: (topAchievementsRows ?? []).map((r) => ({
        name: achievementName(r.achievement_key),
        userCount: r.user_count,
      })),
      monthlyCounts,
      longestStreak: typeof streak === "number" ? streak : 0,
      hiddenGem,
      topTitlesForCast,
    };
  } catch (error) {
    console.error("No se pudo calcular el Resumen de la comunidad:", error);

    return null;
  }
}

/**
 * "Las más vistas de esa lista" (El Canon, data/canon/canon250.ts),
 * a petición explícita del usuario: resuelve los 250 títulos contra
 * TMDb (resolveCanon, lib/canonServer.ts — la misma función que usa
 * app/api/canon/route.ts, llamada aquí directamente en vez de con un
 * salto HTTP a esa ruta) y cuenta, con title_watch_counts (supabase/
 * resumen.sql, concedida también a "anon" para esta página pública),
 * cuántas cuentas distintas ha visto cada uno este año. Devuelve hasta
 * `limit`, de más a menos vistos, descartando los que nadie ha visto.
 */
export async function fetchCommunityCanonRanking(
  year: number,
  limit = 5
): Promise<CommunityCanonPick[]> {
  try {
    const canon = await resolveCanon();
    const resolved = canon.filter(
      (c): c is typeof c & { tmdbId: number } => c.tmdbId !== null
    );

    if (resolved.length === 0) return [];

    const data = await supabaseRpc<{ tmdb_id: number; watcher_count: number }[]>(
      "title_watch_counts",
      {
        p_tmdb_ids: resolved.map((c) => c.tmdbId),
        p_media_types: resolved.map(() => "movie"),
        p_year: year,
      },
      COMMUNITY_WRAPPED_REVALIDATE
    );

    if (!data) return [];

    const countByTmdbId = new Map<number, number>(
      data.map((row) => [row.tmdb_id, row.watcher_count])
    );

    return resolved
      .map((c) => ({
        tmdbId: c.tmdbId,
        title: c.title,
        posterUrl: c.poster ?? undefined,
        watcherCount: countByTmdbId.get(c.tmdbId) ?? 0,
      }))
      .filter((pick) => pick.watcherCount > 0)
      .sort((a, b) => b.watcherCount - a.watcherCount)
      .slice(0, limit);
  } catch (error) {
    console.error("No se pudo calcular El Canon de la comunidad:", error);

    return [];
  }
}
