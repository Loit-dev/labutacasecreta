"use client";

import { supabase } from "./client";
import type { GenreShare } from "@/lib/wrapped";

// Mismas medias que lib/wrapped.ts (AVG_MOVIE_MINUTES/AVG_SERIES_HOURS):
// ninguna fila de `watched` guarda la duración real, así que las
// "horas aprox." de la comunidad usan la misma estimación orientativa
// que el Resumen personal, solo que sumada entre todas las cuentas.
const AVG_MOVIE_MINUTES = 110;
const AVG_SERIES_HOURS = 8;

export type CommunityTopTitle = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterUrl?: string;
  watcherCount: number;
};

export type CommunityPeakDay = { date: string; count: number };

export type CommunityWrappedStats = {
  year: number;
  totalWatched: number;
  totalUsers: number;
  movieCount: number;
  seriesCount: number;
  approxHours: number;
  topGenres: GenreShare[];
  peakDay?: CommunityPeakDay;
  topTitle?: CommunityTopTitle;
  achievementsTotalUnlocked: number;
};

/**
 * Resumen Anual de TODA la comunidad (no el de una cuenta): página
 * pública (/resumen-comunidad), sin login. Cada pieza viene de una
 * función de supabase/migrations/202611281930_wrapped_comunidad.sql
 * que solo agrega cifras (nunca filas por usuario) — mismo patrón de
 * seguridad que fetchMonthRank/fetchYearRank. `null` si no hay
 * supabase configurado, si la migración aún no se ha aplicado, o si
 * no hay ningún dato ese año: la página lo trata como "todavía no hay
 * nada que resumir", igual que el Resumen personal.
 */
export async function fetchCommunityWrappedStats(
  year: number
): Promise<CommunityWrappedStats | null> {
  if (!supabase) return null;

  try {
    const [totalsRes, genresRes, peakRes, topTitleRes, achievementsRes] =
      await Promise.all([
        supabase
          .rpc("community_year_stats", { p_year: year })
          .single<{
            total_watched: number;
            total_users: number;
            movie_count: number;
            series_count: number;
          }>(),
        supabase.rpc("community_top_genres", { p_year: year }),
        supabase
          .rpc("community_peak_day", { p_year: year })
          .maybeSingle<{ seen_date: string; cnt: number }>(),
        supabase
          .rpc("community_top_title", { p_year: year })
          .maybeSingle<{
            tmdb_id: number;
            media_type: "movie" | "tv";
            title: string;
            poster_url: string | null;
            watcher_count: number;
          }>(),
        supabase.rpc("community_achievements_total"),
      ]);

    if (totalsRes.error || !totalsRes.data) return null;

    const totals = totalsRes.data;

    if (totals.total_watched === 0) return null;

    const genreRows: { name: string; cnt: number }[] = genresRes.data ?? [];
    const genreTotal = genreRows.reduce((sum, g) => sum + g.cnt, 0);

    const topGenres: GenreShare[] = genreRows.map((g) => ({
      name: g.name,
      count: g.cnt,
      percent:
        genreTotal > 0 ? Math.round((g.cnt / genreTotal) * 100) : 0,
    }));

    const peak = peakRes.data;
    const topTitleRow = topTitleRes.data;

    const approxHours = Math.round(
      (totals.movie_count * AVG_MOVIE_MINUTES) / 60 +
        totals.series_count * AVG_SERIES_HOURS
    );

    return {
      year,
      totalWatched: totals.total_watched,
      totalUsers: totals.total_users,
      movieCount: totals.movie_count,
      seriesCount: totals.series_count,
      approxHours,
      topGenres,
      peakDay: peak
        ? { date: peak.seen_date, count: peak.cnt }
        : undefined,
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
        typeof achievementsRes.data === "number" ? achievementsRes.data : 0,
    };
  } catch (error) {
    console.error("No se pudo calcular el Resumen de la comunidad:", error);

    return null;
  }
}
