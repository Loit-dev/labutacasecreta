import { normalizeTvGenreIds } from "./tvGenres";
import { ScoredItem } from "@/lib/recommendation/scoring/types";
import { PLATFORMS } from "@/lib/platforms";

import {
  TMDBCredits,
  TMDBMovie,
  TMDBMovieDetails,
  TMDBVideo,
  TMDBWatchProviders,
} from "./types";

// Exportada para construir pósters fuera del mapper (p. ej. en el
// buscador, que solo necesita la miniatura y no una Recommendation
// completa).
export const IMAGE_URL =
  process.env.TMDB_IMAGE_URL ??
  "https://image.tmdb.org/t/p/w500";

const PLACEHOLDER_POSTER = "/placeholder-poster.svg";

// Plataformas que se muestran (y su orden). Cualquier otra se oculta
// para no llenar la tarjeta con servicios minoritarios.
const MAIN_PLATFORMS = [
  "Netflix",
  "Prime Video",
  "Disney+",
  "Max",
  "Movistar+",
  "Filmin",
  "Apple TV+",
  "SkyShowtime",
];

const GENRES: Record<number, string> = {
  12: "Aventura",
  14: "Fantasía",
  16: "Animación",
  99: "Documental",
  18: "Drama",
  27: "Terror",
  28: "Acción",
  35: "Comedia",
  36: "Historia",
  37: "Western",
  53: "Thriller",
  80: "Crimen",
  878: "Ciencia ficción",
  9648: "Misterio",
  10402: "Música",
  10749: "Romance",
  10751: "Familia",
  10752: "Bélica",
};

function normalizeProviderName(providerName: string) {
  const name = providerName
    .trim()
    .toLowerCase();

  if (
    name.includes("amazon") ||
    name.includes("prime")
  ) {
    return "Prime Video";
  }

  if (
    name.includes("netflix")
  ) {
    return "Netflix";
  }

  if (
    name.includes("disney")
  ) {
    return "Disney+";
  }

  if (
    name.includes("hbo") ||
    name.includes("max")
  ) {
    return "Max";
  }

  if (
    name.includes("apple")
  ) {
    return "Apple TV+";
  }

  if (
    name.includes("movistar")
  ) {
    return "Movistar+";
  }

  if (
    name.includes("mubi")
  ) {
    return "MUBI";
  }

  if (
    name.includes("filmin")
  ) {
    return "Filmin";
  }

  if (
    name.includes("flixole")
  ) {
    return "FlixOlé";
  }

  if (name.includes("crunchyroll")) {
    return "Crunchyroll";
  }

  return providerName.trim();
}

function priorityOf(name: string) {
  return MAIN_PLATFORMS.indexOf(name);
}

// Para una misma plataforma, TMDb puede traer varias entradas con
// logos distintos (p. ej. "Amazon Prime Video" e "Prime Video con
// anuncios"), y en qué orden vienen cambia de un título a otro. Antes
// nos quedábamos con la última del array, así que el mismo "Prime
// Video" salía con un logo distinto según la película. Este orden fija
// qué id de TMDb manda para cada nombre, para que siempre se vea el
// mismo logo oficial: el mismo que ya usa el calendario.
const CANONICAL_NAME_BY_PLATFORM_KEY: Record<string, string> = {
  netflix: "Netflix",
  prime: "Prime Video",
  disney: "Disney+",
  max: "Max",
  filmin: "Filmin",
};

const PREFERRED_PROVIDER_IDS: Record<string, number[]> = Object.fromEntries(
  PLATFORMS.map((platform) => [
    CANONICAL_NAME_BY_PLATFORM_KEY[platform.key],
    platform.ids,
  ])
);

function providerRank(name: string, id: number) {
  const order = PREFERRED_PROVIDER_IDS[name];
  const index = order ? order.indexOf(id) : -1;

  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

export interface Recommendation {
  id: number;
  title: string;
  year: number;
  rating: number;
  // Número de votos de TMDb detrás de `rating`. Necesario para el
  // aggregateRating del JSON-LD de Movie/TVSeries: Google exige
  // ratingCount (o reviewCount) para mostrar estrellas en resultados,
  // no basta con la nota media. Ver lib/structuredData.ts.
  voteCount: number;
  // Fecha completa de estreno (YYYY-MM-DD), cuando TMDb la da; `year`
  // de arriba es solo el año, para datePublished en JSON-LD conviene
  // la fecha completa si existe.
  releaseDate?: string;
  runtime: number;
  genres: string[];
  overview: string;
  poster: string;
  // Los 3 primeros (para el póster de la tarjeta)
  providers: {
    id: number;
    name: string;
    logo: string;
  }[];
  // Todas las plataformas de suscripción en España (para los detalles)
  platforms: {
    id: number;
    name: string;
    logo: string;
  }[];
  // Objeto (no solo el nombre) para poder enlazar a su propia ficha,
  // "Modo Director" (/director/[id]), igual que ya se hace con el
  // reparto.
  director?: {
    id: number;
    name: string;
    photo: string | null;
  };
  // Nombres solo (compatibilidad: modal de detalles, puntuación...)
  cast: string[];
  // Reparto con foto, para el carrusel de la ficha de título
  castMembers: {
    id: number;
    name: string;
    character: string;
    photo: string | null;
  }[];
  reason?: string;
  // "main" = 🥇/🥈 por encaje, "surprise" = 🥉,
  // "trending" = lo más visto ahora (solo en «Butaca Exprés»)
  role?: "main" | "surprise" | "trending";
  // Ids de género de TMDb (para aprender de lo que el usuario rechaza)
  genreIds: number[];
  tagline?: string;
  // Clave de YouTube del tráiler (si existe)
  trailerKey?: string;
  // Página de JustWatch con todas las plataformas en España
  watchLink?: string;
}

/**
 * Elige el mejor tráiler de YouTube: en español > oficial > cualquiera.
 * El idioma pesa más que lo de "oficial" para que, si hay un tráiler
 * en castellano (aunque no sea el oficial de distribución), se
 * prefiera siempre a uno en otro idioma.
 */
function pickTrailer(videos: TMDBVideo[] = []) {
  const trailers = videos.filter(
    (video) =>
      video.site === "YouTube" &&
      video.type === "Trailer"
  );

  const score = (video: TMDBVideo) =>
    (video.iso_639_1 === "es" ? 2 : 0) +
    (video.official ? 1 : 0);

  return [...trailers].sort(
    (a, b) => score(b) - score(a)
  )[0]?.key;
}


// Las series usan otros géneros: se pasan a los de película
function genreIdsOf(item: TMDBMovie): number[] {
  const ids = item.genre_ids ?? [];

  return item.title === undefined && item.name !== undefined
    ? normalizeTvGenreIds(ids)
    : ids;
}

export function mapToScoredItem(
  item: TMDBMovie
): ScoredItem {
  return {
    id: item.id,

    title:
      item.title ??
      item.name ??
      "Sin título",

    genres: genreIdsOf(item),

    voteAverage: item.vote_average,

    voteCount: item.vote_count,

    popularity: item.popularity,

    runtime: 0,

    releaseDate:
      item.release_date ??
      item.first_air_date,

    originalLanguage:
      item.original_language,

    score: 0,
  };
}

export function mapRecommendation(
  item: TMDBMovie,
  details?: TMDBMovieDetails,
  providers?: TMDBWatchProviders,
  credits?: TMDBCredits
): Recommendation {
  // Sin logo no podemos pintar el proveedor, así que se descarta.
  // Se incluye el plan con anuncios (p. ej. Disney+ con anuncios):
  // sigue viéndose con la suscripción, solo cambia el tipo de plan.
  const esProviders = [
    ...(providers?.results?.ES?.flatrate ?? []),
    ...(providers?.results?.ES?.ads ?? []),
  ].filter((provider) => provider.logo_path);

  const directorCrew = credits?.crew.find(
    (person) => person.job === "Director"
  );

  // Las series no suelen tener "Director": usamos el creador
  const creator = details?.created_by?.[0];

  const director = directorCrew
    ? {
        id: directorCrew.id,
        name: directorCrew.name,
        photo: directorCrew.profile_path
          ? `${IMAGE_URL}${directorCrew.profile_path}`
          : null,
      }
    : creator
      ? {
          id: creator.id,
          name: creator.name,
          photo: creator.profile_path
            ? `${IMAGE_URL}${creator.profile_path}`
            : null,
        }
      : undefined;

  const platformsByName = new Map<
    string,
    { id: number; name: string; logo: string }
  >();

  for (const provider of esProviders) {
    const name = normalizeProviderName(provider.provider_name);
    const candidate = {
      id: provider.provider_id,
      name,
      logo: `${IMAGE_URL}${provider.logo_path}`,
    };
    const existing = platformsByName.get(name);

    // Si ya había una entrada para esta plataforma, solo se sustituye
    // por una con mejor (menor) rango, para que el logo elegido sea
    // siempre el mismo sin importar en qué orden venga de TMDb.
    if (
      !existing ||
      providerRank(name, candidate.id) <
        providerRank(name, existing.id)
    ) {
      platformsByName.set(name, candidate);
    }
  }

  const platforms = Array.from(platformsByName.values())
    // Solo las plataformas principales, en orden de importancia
    .filter(
      (platform) => priorityOf(platform.name) !== -1
    )
    .sort(
      (a, b) =>
        priorityOf(a.name) - priorityOf(b.name)
    );

  return {
    id: item.id,

    title:
      item.title ??
      item.name ??
      "Sin título",

    year: Number(
      (
        item.release_date ??
        item.first_air_date ??
        "0"
      ).substring(0, 4)
    ),

    rating: Number(
      item.vote_average.toFixed(1)
    ),

    voteCount: item.vote_count ?? 0,

    releaseDate:
      item.release_date ?? item.first_air_date ?? undefined,

    runtime:
      details?.runtime ??
      details?.episode_run_time?.[0] ??
      0,

    genres:
      item.title === undefined && item.name !== undefined
        ? genreIdsOf({
            ...item,
            genre_ids: details?.genres?.length
              ? details.genres.map((genre) => genre.id)
              : item.genre_ids,
          })
            .map(
              (id) =>
                GENRES[id] ??
                details?.genres?.find((g) => g.id === id)?.name
            )
            .filter((name): name is string => Boolean(name))
        : details?.genres?.length
          ? details.genres.map((genre) => genre.name)
          : item.genre_ids
              .map((id) => GENRES[id])
              .filter(Boolean),

    overview: item.overview,

    poster: item.poster_path
      ? `${IMAGE_URL}${item.poster_path}`
      : PLACEHOLDER_POSTER,

    providers: platforms.slice(0, 3),

    platforms,

    director,

    genreIds: genreIdsOf(item),

    tagline: details?.tagline || undefined,

    trailerKey: pickTrailer(
      details?.videos?.results
    ),

    watchLink:
      providers?.results?.ES?.link,

    cast:
      credits?.cast
        .slice(0, 5)
        .map((actor) => actor.name) ?? [],

    // Hasta 10 caras para el carrusel; con menos se ve pelado y con
    // más no cabe cómodo en una fila deslizable.
    castMembers:
      credits?.cast.slice(0, 10).map((actor) => ({
        id: actor.id,
        name: actor.name,
        character: actor.character,
        photo: actor.profile_path
          ? `${IMAGE_URL}${actor.profile_path}`
          : null,
      })) ?? [],
  };
}