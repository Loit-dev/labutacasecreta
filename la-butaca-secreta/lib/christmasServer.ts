import { CHRISTMAS_MOVIES } from "@/data/christmas/christmasMovies";
import { type ChristmasResult } from "@/lib/christmas";
import { mapLimited } from "@/lib/concurrency";
import { logError } from "@/lib/log";
import { searchTitle } from "@/lib/tmdb/api";

const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

// Misma concurrencia que resolveCanon (lib/canonServer.ts) para no
// disparar demasiadas peticiones a la vez contra TMDb.
const CONCURRENCY = 10;

/**
 * Resuelve las 40 películas de Clásicos navideños
 * (data/christmas/christmasMovies.ts) contra TMDb. Extraído de
 * app/api/navidad/route.ts (que sigue usándola para su respuesta) para
 * que app/lista/[id]/page.tsx también pueda llamarla directamente
 * desde el servidor, sin un salto HTTP a la propia ruta: así el HTML
 * de /lista/navidad ya lleva los 40 pósters en el primer render
 * (hoy llegaban vacíos y se rellenaban por un fetch en el cliente, lo
 * que los dejaba invisibles para un rastreador que no ejecute JS, y
 * de paso ahorra esa ida y vuelta visible para cualquier visitante).
 * Cada búsqueda concreta (searchTitle) ya se cachea 24h por su cuenta
 * en la Data Cache de Next.js, así que ambos llamantes comparten el
 * mismo trabajo en vez de duplicarlo.
 */
export async function resolveNavidad(): Promise<ChristmasResult[]> {
  return mapLimited(CHRISTMAS_MOVIES, CONCURRENCY, async (entry) => {
    try {
      const match = await searchTitle("movie", entry.query, entry.year);

      const result: ChristmasResult = {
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
      logError("navidad.resolve", error, { query: entry.query });

      return {
        title: entry.title,
        year: entry.year,
        decade: entry.decade,
        director: entry.director,
        country: entry.country,
        tmdbId: null,
        poster: null,
        rating: 0,
      } satisfies ChristmasResult;
    }
  });
}
