import { NextResponse } from "next/server";

import { CHRISTMAS_MOVIES } from "@/data/christmas/christmasMovies";
import { type ChristmasResult } from "@/lib/christmas";
import { mapLimited } from "@/lib/concurrency";
import { searchTitle } from "@/lib/tmdb/api";
import { logError } from "@/lib/log";

/**
 * Copia casi literal de app/api/canon/route.ts (misma estructura,
 * misma caché de 24h, misma concurrencia), resolviendo
 * data/christmas/christmasMovies.ts en vez de data/canon/canon250.ts
 * — "Lista oficial de películas navideñas, igual que la de El Canon".
 */

// La lista apenas cambia (es editorial, no un dato en vivo), así que
// se puede cachear mucho tiempo, igual que /api/canon. Literal, no una
// expresión calculada: Next.js analiza este export de forma estática.
export const revalidate = 86400;

const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

// Misma concurrencia que /api/canon para no disparar demasiadas
// peticiones a la vez contra TMDb.
const CONCURRENCY = 10;

export async function GET() {
  try {
    const resolved = await mapLimited(
      CHRISTMAS_MOVIES,
      CONCURRENCY,
      async (entry) => {
        try {
          const match = await searchTitle("movie", entry.query, entry.year);

          const result: ChristmasResult = {
            title: entry.title,
            year: entry.year,
            decade: entry.decade,
            director: entry.director,
            country: entry.country,
            tmdbId: match?.id ?? null,
            poster: match?.poster_path
              ? `${POSTER_BASE}${match.poster_path}`
              : null,
            rating: match?.vote_average
              ? Math.round(match.vote_average * 10) / 10
              : 0,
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
      }
    );

    return NextResponse.json(resolved);
  } catch (error) {
    logError("navidad.route", error);

    return NextResponse.json(
      { error: "No se pudo cargar la lista de películas navideñas." },
      { status: 500 }
    );
  }
}
