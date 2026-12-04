import { NextRequest, NextResponse } from "next/server";

import {
  daysInMonth,
  groupByDay,
  mergeSources,
  monthRange,
  parseMonth,
  type CalendarEntry,
} from "@/lib/calendar";
import { mapLimited } from "@/lib/concurrency";
import { PLATFORMS, type PlatformKey } from "@/lib/platforms";
import {
  discoverCalendar,
  findTvByExternalId,
  getProviderLogos,
  getDigitalDate,
  getFlatrateIds,
  getFallback,
  getTvFlatrateIds,
  searchTitle,
} from "@/lib/tmdb/api";
import {
  premieresFrom,
  premiereNote,
  type TvmazeEpisode,
} from "@/lib/tvmaze";
import type { TMDBMovie } from "@/lib/tmdb/types";
import { DESTACADOS } from "@/data/calendar/destacados";
import { translateToSpanish } from "@/lib/translate";
import { getFallbackPoster } from "@/lib/posterFallback";
import { IMPORTADOS } from "@/data/calendar/decine21";
import { clientIp, isRateLimited } from "@/lib/rateLimit";
import { logError } from "@/lib/log";

// Antes era force-dynamic: la respuesta solo depende de `month` (nada
// personalizado por usuario), así que cada visita repetía las ~10
// consultas simultáneas a TMDb por plataforma/tipo más TVmaze, logos y
// el fallback de pósters — el gasto que el comentario de abajo ya
// advertía, pero en cada petición en vez de solo la primera. Con
// revalidate se cachea por mes (igual que canon/navidad) y el trabajo
// pesado se hace como mucho una vez por hora.
export const revalidate = 3600;

// Comprobar un mes entero contra TVmaze son muchas consultas la primera vez
export const maxDuration = 60;

const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

// Consultas simultáneas a TMDb al comprobar fechas de estreno
const CONCURRENCY = 10;

function toEntry(
  item: TMDBMovie,
  type: "movie" | "tv",
  date: string,
  platform: PlatformKey,
  note?: string
): CalendarEntry {
  return {
    id: item.id,
    type,
    title: item.title ?? item.name ?? "Sin título",
    date,
    poster: item.poster_path
      ? `${POSTER_BASE}${item.poster_path}`
      : null,
    overview: item.overview ?? "",
    rating: Math.round((item.vote_average ?? 0) * 10) / 10,
    popularity: item.popularity ?? 0,
    platforms: [platform],
    ...(note ? { note } : {}),
  };
}

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Calendario de un día de TVmaze (con un reintento si pide esperar). */
async function fetchSchedule(date: string): Promise<TvmazeEpisode[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(
      `https://api.tvmaze.com/schedule/web?date=${date}`,
      { next: { revalidate: 60 * 60 * 24 } }
    );

    if (response.status === 429) {
      await sleep(1500);
      continue;
    }

    if (!response.ok) throw new Error(`TVmaze ${response.status}`);

    const data: unknown = await response.json();

    return Array.isArray(data) ? (data as TvmazeEpisode[]) : [];
  }

  throw new Error("TVmaze ocupado");
}

/**
 * Series y temporadas nuevas según TVmaze, comprobadas en TMDb para
 * saber que de verdad están en esa plataforma en España.
 */
async function tvmazeEntries(
  year: number,
  month: number
): Promise<CalendarEntry[]> {
  const pad = (n: number) => String(n).padStart(2, "0");

  const dates = Array.from(
    { length: daysInMonth(year, month) },
    (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`
  );

  const schedules = await mapLimited(dates, 4, (date) =>
    fetchSchedule(date).catch((error) => {
      logError("calendar.tvmaze.fetchSchedule", error, { date });
      return [] as TvmazeEpisode[];
    })
  );

  const premieres = schedules.flatMap((episodes) =>
    premieresFrom(episodes)
  );

  const resolved = await mapLimited(
    premieres,
    CONCURRENCY,
    async (premiere): Promise<CalendarEntry | null> => {
      try {
        const found = premiere.imdb
          ? await findTvByExternalId(premiere.imdb, "imdb_id")
          : premiere.tvdb
            ? await findTvByExternalId(premiere.tvdb, "tvdb_id")
            : null;

        if (!found) return null;

        const available = await getTvFlatrateIds(found.id);

        const platform = PLATFORMS.find(
          (candidate) =>
            candidate.key === premiere.platform &&
            candidate.ids.some((id) => available.includes(id))
        );

        if (!platform) return null;

        return {
          id: found.id,
          type: "tv",
          title: found.name ?? premiere.name,
          date: premiere.date,
          poster: found.poster_path
            ? `${POSTER_BASE}${found.poster_path}`
            : null,
          overview: found.overview ?? "",
          rating: Math.round((found.vote_average ?? 0) * 10) / 10,
          popularity: found.popularity ?? 0,
          platforms: [platform.key],
          note: premiereNote(premiere.season),
        };
      } catch (error) {
        logError("calendar.tvmaze.resolvePremiere", error, {
          name: premiere.name,
          date: premiere.date,
        });
        return null;
      }
    }
  );

  return resolved.filter(
    (entry): entry is CalendarEntry => entry !== null
  );
}

/**
 * Estrenos de la lista manual que caen en este mes. Se ignoran si TMDb
 * ya trae ese título (`known`).
 */
async function destacados(
  from: string,
  to: string,
  known: Set<string>
): Promise<CalendarEntry[]> {
  const inMonth = DESTACADOS.filter(
    (item) => item.date >= from && item.date <= to
  );

  const found = await mapLimited(
    inMonth,
    CONCURRENCY,
    async (item): Promise<CalendarEntry | null> => {
      const note = item.note ?? "Novedad en la plataforma";

      let match: TMDBMovie | null = null;

      if (item.match !== false) {
        try {
          match = await searchTitle(item.type, item.query, item.year);
        } catch (error) {
          logError("calendar.destacados.searchTitle", error, {
            query: item.query,
            date: item.date,
          });
          match = null;
        }
      }

      if (match && known.has(`${item.type}|${match.id}`)) return null;

      let base: CalendarEntry;

      if (match) {
        base = toEntry(match, item.type, item.date, item.platform, note);
      } else {
        // Sin coincidencia en TMDb: se enseña solo con el título, sin
        // ficha propia a la que enlazar (id negativo y único para que
        // no se mezcle con otros). Pero que no haya ficha confirmada
        // no significa que no haya ninguna imagen: antes se enseñaba
        // directamente una tarjeta gris, cuando TVmaze (series) o
        // Wikipedia casi siempre tienen algo, aunque sea un cartel
        // provisional o una foto de producción — mejor eso que nada,
        // la propia etiqueta "Sin contrastar" ya avisa de que no está
        // confirmado.
        let unverifiedPoster: string | null = null;

        try {
          unverifiedPoster = await getFallbackPoster(item.type, item.query);
        } catch (error) {
          logError("calendar.destacados.fallbackPoster", error, {
            query: item.query,
          });
        }

        base = {
          id: -(DESTACADOS.indexOf(item) + 1),
          type: item.type,
          title: item.query,
          date: item.date,
          poster: unverifiedPoster,
          overview: "",
          rating: 0,
          popularity: 0,
          platforms: [item.platform],
          note,
          unverified: true,
        };
      }

      // Por delante de lo demás de su día, en el orden de la lista
      const position = DESTACADOS.indexOf(item);

      return {
        ...base,
        popularity: 10000 - position,
      };
    }
  );

  return found.filter(
    (entry): entry is CalendarEntry => entry !== null
  );
}

/**
 * Estrenos importados de decine21 que caen en este mes. La plataforma se
 * busca en TMDb (suscripción en España, solo las cinco nuestras); si TMDb
 * no sabe dónde está se usa la indicada a mano o se descarta.
 */
async function importados(
  from: string,
  to: string,
  known: Set<string>
): Promise<CalendarEntry[]> {
  const inMonth = IMPORTADOS.filter(
    (item) => item.date >= from && item.date <= to
  );

  const found = await mapLimited(
    inMonth,
    CONCURRENCY,
    async (item): Promise<CalendarEntry | null> => {
      try {
        // En temporadas nuevas el año de la fuente no es el de la serie
        const match = await searchTitle(
          item.type,
          item.query,
          item.type === "tv" && item.season ? undefined : item.year
        );

        if (!match) return null;
        if (known.has(`${item.type}|${match.id}`)) return null;

        const available = await getFlatrateIds(item.type, match.id);

        const platform =
          PLATFORMS.find((candidate) =>
            candidate.ids.some((id) => available.includes(id))
          )?.key ?? item.platform;

        if (!platform) return null;

        const note =
          item.type === "tv" && item.season
            ? premiereNote(item.season)
            : "Novedad en la plataforma";

        let entry = toEntry(
          match,
          item.type,
          item.date,
          platform,
          note
        );

        // Completa póster/sinopsis que falten con la ficha en inglés
        if (!entry.poster || !entry.overview) {
          try {
            const fallback = await getFallback(item.type, match.id);

            const overview = entry.overview
              ? entry.overview
              : await translateToSpanish(fallback.overview);

            let poster =
              entry.poster ??
              (fallback.poster_path
                ? `${POSTER_BASE}${fallback.poster_path}`
                : null);

            if (!poster) {
              poster = await getFallbackPoster(
                item.type,
                entry.title
              );
            }

            entry = { ...entry, poster, overview };
          } catch (error) {
            // Sin ficha de repuesto: se queda como está
            logError("calendar.importados.fallback", error, {
              query: item.query,
              date: item.date,
            });
          }
        }

        known.add(`${item.type}|${match.id}`);

        return entry;
      } catch (error) {
        logError("calendar.importados.resolve", error, {
          query: item.query,
          date: item.date,
        });
        return null;
      }
    }
  );

  return found.filter(
    (entry): entry is CalendarEntry => entry !== null
  );
}

export async function GET(request: NextRequest) {
  // El primer mes sin caché consulta TMDb y TVmaze muchas veces
  if (isRateLimited(`calendar:${clientIp(request)}`, 30, 60_000)) {
    return NextResponse.json(
      { error: "Demasiadas peticiones, prueba en un minuto." },
      { status: 429 }
    );
  }

  const month = parseMonth(
    request.nextUrl.searchParams.get("month")
  );

  if (!month) {
    return NextResponse.json(
      { error: "Mes no válido (usa AAAA-MM)." },
      { status: 400 }
    );
  }

  const { from, to } = monthRange(month.year, month.month);

  try {
    // Una consulta por plataforma y tipo (así sabemos dónde se estrena)
    const searches = PLATFORMS.flatMap((platform) =>
      (["movie", "tv"] as const).map((type) => ({
        platform,
        type,
      }))
    );

    // Logos y TVmaze no dependen de nada de lo anterior: se lanzan ya
    // mismo y se recogen más abajo, en paralelo con todo lo demás, en
    // vez de esperar a que termine la consulta a TMDb para empezarlos.
    const logosPromise = getProviderLogos(
      PLATFORMS.flatMap((platform) => platform.ids)
    ).catch((error) => {
      logError("calendar.providerLogos", error);
      return {} as Record<number, string>;
    });

    const tvmazePromise = tvmazeEntries(month.year, month.month).catch(
      (error) => {
        logError("calendar.tvmazeEntries", error, { month: month.key });
        return [] as CalendarEntry[];
      }
    );

    const results = await Promise.allSettled(
      searches.map(async ({ platform, type }) => {
        const page = await discoverCalendar(type, {
          from,
          to,
          providerIds: platform.ids,
        });

        if (type === "tv") {
          return page.results
            .map((item) => ({
              item,
              date: item.first_air_date ?? "",
            }))
            .filter(
              ({ date }) => date >= from && date <= to
            )
            .map(({ item, date }) =>
              toEntry(item, "tv", date, platform.key)
            );
        }

        // Películas: la fecha buena es la del estreno digital
        const dated = await mapLimited(
          page.results,
          CONCURRENCY,
          async (item) => {
            try {
              return {
                item,
                digital: await getDigitalDate(item.id),
              };
            } catch (error) {
              logError("calendar.getDigitalDate", error, {
                movieId: item.id,
                title: item.title,
                platform: platform.key,
              });
              return { item, digital: null };
            }
          }
        );

        return dated
          .filter(
            (
              entry
            ): entry is {
              item: TMDBMovie;
              digital: { date: string; region: "ES" | "US" | "OTHER" };
            } =>
              // El "discover" ya exige que esté en esta plataforma en
              // España (watch_region=ES); lo único que puede faltar es
              // que TMDb tenga la fecha digital *etiquetada* como España
              // en vez de EE. UU. (muy habitual, sobre todo en meses
              // futuros: el estreno en EE. UU. se anuncia antes y es el
              // único que TMDb rellena por ahora). Antes se exigía
              // region === "ES" y eso descartaba películas que sí están
              // confirmadas en la plataforma, solo que con la fecha
              // apuntada en otro país; de ahí que meses como el que
              // viene se vieran mucho más vacíos que el actual.
              !!entry.digital &&
              entry.digital.date >= from &&
              entry.digital.date <= to
          )
          .map(({ item, digital }) =>
            toEntry(
              item,
              "movie",
              digital.date,
              platform.key,
              digital.region === "ES"
                ? undefined
                : "Fecha aproximada (sin confirmar en España)"
            )
          );
      })
    );

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        logError("calendar.platformSearch", result.reason, {
          platform: searches[index].platform.key,
          type: searches[index].type,
          month: month.key,
        });
      }
    });

    const failed = results.filter(
      (result) => result.status === "rejected"
    ).length;

    if (failed === results.length) {
      return NextResponse.json(
        { error: "No se pudo consultar el calendario." },
        { status: 502 }
      );
    }

    const tmdbEntries = results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : []
    );

    // Contraste con TVmaze (lanzado en paralelo más arriba); si falla,
    // se sigue solo con TMDb
    const tvmaze = await tvmazePromise;

    const merged = mergeSources(tmdbEntries, tvmaze);

    const known = new Set(
      merged.map((entry) => `${entry.type}|${entry.id}`)
    );

    const extra = await destacados(from, to, known).catch((error) => {
      logError("calendar.destacados", error, { month: month.key });
      return [] as CalendarEntry[];
    });

    for (const entry of extra) known.add(`${entry.type}|${entry.id}`);

    const imported = await importados(from, to, known).catch((error) => {
      logError("calendar.importados", error, { month: month.key });
      return [] as CalendarEntry[];
    });

    const entries = [...merged, ...extra, ...imported];

    // Logos de cada plataforma (lanzado en paralelo más arriba; si no se
    // pueden leer, la web usa texto)
    const logos: Partial<Record<PlatformKey, string>> = {};
    const byId = await logosPromise;

    for (const platform of PLATFORMS) {
      const id = platform.ids.find((candidate) => byId[candidate]);

      if (id) logos[platform.key] = byId[id];
    }

    return NextResponse.json(
      {
        month: month.key,
        days: groupByDay(entries),
        logos,
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    logError("calendar.route", error, { month: month.key });
    return NextResponse.json(
      { error: "No se pudo consultar el calendario." },
      { status: 502 }
    );
  }
}
