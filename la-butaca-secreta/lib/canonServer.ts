import { CANON } from "@/data/canon/canon250";
import { type CanonResult } from "@/lib/canon";
import { mapLimited } from "@/lib/concurrency";
import { logError } from "@/lib/log";
import { searchTitle } from "@/lib/tmdb/api";

const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

// Resolver 250 títulos de golpe contra TMDb: la misma concurrencia que
// usa el calendario para no disparar demasiadas peticiones a la vez.
const CONCURRENCY = 10;

/**
 * Resuelve los 250 títulos de El Canon (data/canon/canon250.ts) contra
 * TMDb. Extraído de app/api/canon/route.ts (que sigue usándola para su
 * respuesta) para que lib/supabase/communityWrapped.ts también pueda
 * llamarla directamente desde el servidor, sin un salto HTTP a la
 * propia ruta: cada búsqueda concreta (searchTitle) ya se cachea 24h
 * por su cuenta en la Data Cache de Next.js, así que ambos llamantes
 * comparten el mismo trabajo en vez de duplicarlo.
 */
export async function resolveCanon(): Promise<CanonResult[]> {
  return mapLimited(CANON, CONCURRENCY, async (entry) => {
    try {
      const match = await searchTitle("movie", entry.query, entry.year);

      const result: CanonResult = {
        title: entry.title,
        year: entry.year,
        decade: entry.decade,
        director: entry.director,
        country: entry.country,
        tmdbId: match?.id ?? null,
        poster: match?.poster_path ? `${POSTER_BASE}${match.poster_path}` : null,
        rating: match?.vote_average ? Math.round(match.vote_average * 10) / 10 : 0,
      };

      return result;
    } catch (error) {
      logError("canon.resolve", error, { query: entry.query });

      return {
        title: entry.title,
        year: entry.year,
        decade: entry.decade,
        director: entry.director,
        country: entry.country,
        tmdbId: null,
        poster: null,
        rating: 0,
      } satisfies CanonResult;
    }
  });
}
