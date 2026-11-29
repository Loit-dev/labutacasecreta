/**
 * Cálculo puro del estado de logros, sin React ni Supabase (mismo
 * patrón que lib/compatibility.ts y lib/summary.ts), a partir de datos
 * ya traídos del servidor. La detección es perezosa: esta función se
 * llama cada vez que se abre el perfil/pantalla de logros, nunca en
 * segundo plano (ver claude/sistema-logros.md).
 */

import type { Rating } from "@/lib/rating";
import {
  ALL_FAMILIES,
  GENERAL_FAMILIES,
  GENRE_FAMILIES,
  SEASONAL_ACHIEVEMENTS,
  type Tier,
} from "./catalog";
import { isKnownChristmasTitle } from "./christmasTitles";

/**
 * Proyección mínima de `watched` para calcular logros: a diferencia
 * de WatchedRow (lib/supabase/summary.ts, limitado a 400 filas "de
 * sobra" para Mi Resumen), aquí hace falta el historial COMPLETO sin
 * límite — varios umbrales (Total visto hasta 1000, géneros hasta
 * 150...) superan ese límite, así que usar el historial recortado
 * haría que esos niveles nunca se pudiesen alcanzar.
 */
export type AchievementWatchedRow = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  rating?: Rating;
  genres: string[];
  seenAt: string;
  /** Media de TMDb (0-10) en el momento de verla. Ausente en filas guardadas antes de añadir esta columna. */
  tmdbVoteAverage?: number;
};

export type AchievementProgress = {
  key: string;
  level: Tier; // 0 = sin empezar
  value: number; // valor actual de la métrica
  nextThreshold?: number; // umbral del siguiente nivel, si queda alguno
};

export type SeasonalProgress = {
  key: string;
  unlocked: boolean;
  /** true si estamos dentro de la ventana de fechas ahora mismo. */
  windowOpen: boolean;
};

export type AchievementsInput = {
  /** Historial completo de "vistos" (ver AchievementWatchedRow). */
  watched: AchievementWatchedRow[];
  friendsCount: number;
  /** Nº de amigos con los que la compatibilidad ya calculada llega a ≥80%. */
  compatibleFriendsCount: number;
  listsCount: number;
  recommendationsSentCount: number;
  shareEventsCount: number;
  /** Tamaño actual de "Mi lista" (lib/watchlist.ts, local al navegador). */
  savedCount?: number;
  /** Nº actual de "No me apetece" guardados (lib/rejected.ts, local al navegador). */
  discardedCount?: number;
  /**
   * Nº de películas de El Canon (data/canon/canon250.ts) ya vistas.
   * Se calcula fuera (intersección entre /api/canon y el historial de
   * películas vistas), no aquí: esta función sigue sin tocar fetch.
   */
  canonCount?: number;
  /**
   * tmdbId de las películas de la lista oficial "Clásicos navideños"
   * (data/christmas/christmasMovies.ts) ya resueltas contra TMDb, para
   * el logro estacional "Navideño" — a petición explícita ("únelos"):
   * antes ese logro solo reconocía los 11 títulos sueltos y
   * cableados de christmasTitles.ts; ahora, además, cualquiera de los
   * 40 de la lista oficial cuenta igual. Se calcula fuera (fetch a
   * /api/navidad), no aquí, mismo motivo que canonCount. Opcional y en
   * UNIÓN con christmasTitles.ts (nunca en su lugar): si esta lista
   * tarda en cargar o falla, el logro sigue reconociendo al menos los
   * 11 de siempre.
   */
  christmasTmdbIds?: Set<number>;
  now?: Date;
};

/**
 * `watched.genres` guarda el nombre tal cual lo dio TMDb en el
 * momento de verlo, y eso a veces difiere del nombre que usa hoy el
 * resto de la web (ver lib/genreEmoji.ts): el género 53 puede estar
 * guardado como "Suspense" en filas antiguas aunque el catálogo de
 * logros (y el resto de la app) lo llame "Thriller". Sin normalizar
 * esto aquí, "Géneros vistos" contaba el mismo género dos veces como
 * si fueran distintos, y el logro de género "Thriller" nunca sumaba
 * esas filas.
 */
function normalizeGenre(genre: string): string {
  return genre === "Suspense" ? "Thriller" : genre;
}

function dateKeyDay(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Marcar como visto pone `seen_at` a "ahora", así que catalogar de
 * golpe varios títulos antiguos (p. ej. al rellenar el diario por
 * primera vez) deja varias filas con timestamps casi idénticos, sin
 * que se hayan visto ese día de verdad. Para que "Volumen diario" no
 * se pueda inflar así, dos vistos separados por menos de este tiempo
 * cuentan como uno solo — una peli real dura más que esto.
 */
const MIN_GAP_BETWEEN_VISTOS_MS = 20 * 60 * 1000; // 20 minutos

/** Más títulos vistos "de verdad" (ver MIN_GAP_BETWEEN_VISTOS_MS) en un único día. */
function maxDailyVolume(rows: AchievementWatchedRow[]): number {
  const byDay = new Map<string, number[]>();

  for (const row of rows) {
    const date = new Date(row.seenAt);
    const key = dateKeyDay(date);
    const list = byDay.get(key) ?? [];
    list.push(date.getTime());
    byDay.set(key, list);
  }

  let max = 0;

  for (const timestamps of byDay.values()) {
    timestamps.sort((a, b) => a - b);

    let count = 0;
    let lastCounted: number | null = null;

    for (const t of timestamps) {
      if (lastCounted === null || t - lastCounted >= MIN_GAP_BETWEEN_VISTOS_MS) {
        count++;
        lastCounted = t;
      }
    }

    max = Math.max(max, count);
  }

  return max;
}

/** Días seguidos (hasta hoy o ayer) con algo visto — igual criterio que Mi Resumen. */
function currentStreak(rows: AchievementWatchedRow[], now: Date): number {
  const days = new Set(rows.map((row) => dateKeyDay(new Date(row.seenAt))));

  if (days.size === 0) return 0;

  const cursor = new Date(now);

  if (!days.has(dateKeyDay(cursor))) {
    cursor.setDate(cursor.getDate() - 1);

    if (!days.has(dateKeyDay(cursor))) return 0;
  }

  let streak = 0;

  while (days.has(dateKeyDay(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function levelFor(value: number, thresholds: readonly number[]): Tier {
  let level = 0;

  for (const threshold of thresholds) {
    if (value >= threshold) level++;
  }

  return level as Tier;
}

function nextThresholdFor(
  value: number,
  thresholds: readonly number[]
): number | undefined {
  return thresholds.find((t) => value < t);
}

function monthDayNumber(month: number, day: number): number {
  return month * 100 + day;
}

function isWithinWindow(
  date: Date,
  window: { startMonth: number; startDay: number; endMonth: number; endDay: number }
): boolean {
  const md = monthDayNumber(date.getMonth() + 1, date.getDate());
  const start = monthDayNumber(window.startMonth, window.startDay);
  const end = monthDayNumber(window.endMonth, window.endDay);

  return start <= end ? md >= start && md <= end : md >= start || md <= end;
}

export type AchievementsState = {
  general: AchievementProgress[];
  genero: AchievementProgress[];
  seasonal: SeasonalProgress[];
  /** Total de familias con algún nivel conseguido (para el "X de 35"). */
  startedCount: number;
  totalFamilies: number;
};

export function computeAchievements(input: AchievementsInput): AchievementsState {
  const now = input.now ?? new Date();
  const rated = input.watched.filter((r) => r.rating !== undefined);
  const lowRated = rated.filter((r) => (r.rating ?? 0) <= 2);

  // "Nota media": veces que mi nota queda ≥1 punto por debajo de la
  // media de TMDb para ese título, en la misma escala 1-5 (TMDb usa
  // 0-10, así que se divide entre 2). Solo cuenta sobre títulos
  // vistos DESPUÉS de que se empezó a guardar tmdbVoteAverage — los
  // anteriores no tienen ese dato y se ignoran (ver limitación en
  // claude/sistema-logros.md).
  const belowAverageCount = rated.filter((r) => {
    const avg = r.tmdbVoteAverage;
    if (avg === undefined || avg === null) return false;
    return (r.rating ?? 0) <= avg / 2 - 1;
  }).length;

  const genreCounts = new Map<string, number>();
  for (const row of input.watched) {
    for (const genre of row.genres) {
      const key = normalizeGenre(genre);
      genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1);
    }
  }

  const metricByKey: Record<string, number> = {
    volumen_diario: maxDailyVolume(input.watched),
    total_visto: input.watched.length,
    racha: currentStreak(input.watched, now),
    valoraciones: rated.length,
    valoraciones_bajas: lowRated.length,
    nota_media: belowAverageCount,
    generos_vistos: genreCounts.size,
    amigos: input.friendsCount,
    compatibilidad: input.compatibleFriendsCount,
    compartir: input.shareEventsCount,
    recomendaciones: input.recommendationsSentCount,
    listas_creadas: input.listsCount,
    guardadas: input.savedCount ?? 0,
    no_me_apetece: input.discardedCount ?? 0,
    canon_visto: input.canonCount ?? 0,
  };

  const general: AchievementProgress[] = GENERAL_FAMILIES.map((f) => {
    const value = metricByKey[f.key] ?? 0;
    return {
      key: f.key,
      level: levelFor(value, f.thresholds),
      value,
      nextThreshold: nextThresholdFor(value, f.thresholds),
    };
  });

  const genero: AchievementProgress[] = GENRE_FAMILIES.map((f) => {
    const value = genreCounts.get(f.name) ?? 0;
    return {
      key: f.key,
      level: levelFor(value, f.thresholds),
      value,
      nextThreshold: nextThresholdFor(value, f.thresholds),
    };
  });

  const seasonal: SeasonalProgress[] = SEASONAL_ACHIEVEMENTS.map((s) => {
    const windowOpen = isWithinWindow(now, s.window);

    const unlocked = input.watched.some((row) => {
      const seenAt = new Date(row.seenAt);
      if (!isWithinWindow(seenAt, s.window)) return false;

      if (s.requiresKnownTitles) {
        if (isKnownChristmasTitle(row.tmdbId, row.mediaType)) return true;

        // Unión con la lista oficial (ver christmasTmdbIds más arriba):
        // esa lista es solo de películas (igual que El Canon), así que
        // una serie nunca cuenta por aquí, aunque sí puede por la lista
        // corta de christmasTitles.ts (comprobada justo arriba).
        return (
          row.mediaType === "movie" &&
          (input.christmasTmdbIds?.has(row.tmdbId) ?? false)
        );
      }

      return s.genre ? row.genres.includes(s.genre) : true;
    });

    return { key: s.key, unlocked, windowOpen };
  });

  const startedCount =
    general.filter((p) => p.level > 0).length +
    genero.filter((p) => p.level > 0).length +
    seasonal.filter((p) => p.unlocked).length;

  return {
    general,
    genero,
    seasonal,
    startedCount,
    totalFamilies: ALL_FAMILIES.length + SEASONAL_ACHIEVEMENTS.length,
  };
}

/**
 * Compara el estado actual con los niveles ya guardados en BD y
 * devuelve solo los niveles NUEVOS (para insertarlos y para el toast
 * de desbloqueo). `storedLevels` es el nivel máximo ya registrado por
 * familia (0 si nunca se guardó nada).
 */
export function diffNewLevels(
  state: AchievementsState,
  storedLevels: Record<string, number>
): { key: string; level: Tier }[] {
  const result: { key: string; level: Tier }[] = [];

  for (const p of [...state.general, ...state.genero]) {
    const stored = storedLevels[p.key] ?? 0;
    for (let lvl = stored + 1; lvl <= p.level; lvl++) {
      result.push({ key: p.key, level: lvl as Tier });
    }
  }

  return result;
}
