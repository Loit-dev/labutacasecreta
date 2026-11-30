/**
 * Páginas SEO de «género + plataforma» (/pelis/terror/netflix,
 * /series/comedia/prime...). No son resultado del cuestionario: son
 * listados fijos, pensados para aparecer en búsquedas y traer gente
 * nueva, que luego invitamos a probar el cuestionario o Butaca Exprés.
 *
 * Reutiliza el mismo motor de discover/scoring que el resto de la
 * app (lib/recommendation, lib/tmdb) en vez de duplicar lógica.
 */

import { discoverMovies, discoverTV } from "@/lib/tmdb/api";
import { mapRecommendation, type Recommendation } from "@/lib/tmdb/mapper";
import {
  PreferredGenreMap,
  RecommendationFilters,
} from "@/lib/recommendation/filters";
import { PLATFORMS, type PlatformKey } from "@/lib/platforms";

export type CatalogType = "movie" | "tv";

export type CatalogGenre = {
  // Segmento de la URL
  slug: string;
  // Clave del cuestionario (profile.preferredGenre / PreferredGenreMap)
  key: string;
  // Para frases como «películas de terror»
  label: string;
};

export const CATALOG_GENRES: CatalogGenre[] = [
  { slug: "terror", key: "horror", label: "terror" },
  { slug: "comedia", key: "comedy", label: "comedia" },
  { slug: "accion", key: "action", label: "acción" },
  { slug: "thriller", key: "thriller", label: "thriller" },
  { slug: "drama", key: "drama", label: "drama" },
  { slug: "romance", key: "romance", label: "romance" },
  { slug: "ciencia-ficcion", key: "scifi", label: "ciencia ficción" },
  { slug: "familia", key: "family", label: "familia" },
];

export function genreBySlug(slug: string): CatalogGenre | undefined {
  return CATALOG_GENRES.find((genre) => genre.slug === slug);
}

export function platformBySlug(
  slug: string
): (typeof PLATFORMS)[number] | undefined {
  return PLATFORMS.find((platform) => platform.key === slug);
}

/**
 * Para enlazar desde una ficha de título (lib/tmdb/shared.ts) a su
 * página de catálogo: busca el género del catálogo que coincide con
 * el nombre de género que ya muestra la ficha (p. ej. "Comedia").
 */
export function genreSlugForLabel(label: string): string | undefined {
  const normalized = label.trim().toLowerCase();

  return CATALOG_GENRES.find((genre) => genre.label === normalized)?.slug;
}

/** Igual que genreSlugForLabel, pero con el nombre de la plataforma. */
export function platformKeyForName(name: string): PlatformKey | undefined {
  const normalized = name.trim().toLowerCase();

  return PLATFORMS.find(
    (platform) => platform.label.toLowerCase() === normalized
  )?.key;
}

export function catalogParams(): {
  genero: string;
  plataforma: PlatformKey;
}[] {
  return CATALOG_GENRES.flatMap((genre) =>
    PLATFORMS.map((platform) => ({
      genero: genre.slug,
      plataforma: platform.key,
    }))
  );
}

const RESULTS_LIMIT = 12;

export type CatalogPage = {
  genre: CatalogGenre;
  platform: (typeof PLATFORMS)[number];
  items: Recommendation[];
};

/**
 * Nombres de hasta 3 títulos reales de un listado, en forma de frase
 * ("Title A, Title B o Title C"). Se usa para tejer contenido real y
 * distinto en las 40 páginas de género+plataforma (título, meta-
 * descripción y párrafo de intro): sin esto, el texto solo cambia el
 * género/plataforma y Google las trata como contenido plantillado
 * casi duplicado (causa confirmada de que las rastree y no las
 * indexe). Devuelve "" si no hay títulos (listado vacío).
 */
export function titlesPhrase(items: Recommendation[]): string {
  const names = items.slice(0, 3).map((item) => item.title);

  if (names.length === 0) return "";
  if (names.length === 1) return names[0];

  const last = names[names.length - 1];
  const rest = names.slice(0, -1);

  return `${rest.join(", ")} o ${last}`;
}

/**
 * Carga los títulos de una combinación género+plataforma. Devuelve
 * null si el género o la plataforma no existen (404 en la página).
 */
export async function fetchCatalogPage(
  type: CatalogType,
  generoSlug: string,
  plataformaSlug: string
): Promise<CatalogPage | null> {
  const genre = genreBySlug(generoSlug);
  const platform = platformBySlug(plataformaSlug);

  if (!genre || !platform) return null;

  const targetGenres = PreferredGenreMap[genre.key] ?? [];

  const filters: RecommendationFilters = {
    type,
    withGenres: targetGenres,
    withGenresAny: targetGenres.length > 1,
    // Igual que en el cuestionario: en "familia" no queremos que se
    // cuele terror, thriller o crimen.
    withoutGenres: genre.key === "family" ? [27, 53, 80] : [],
    providerIds: platform.ids,
    sortBy: "popularity.desc",
  };

  // Si TMDb falla (caída puntual, token mal configurado...) la página
  // no debe reventar: se muestra con la lista vacía (el cuerpo de la
  // página ya tiene un mensaje para eso) en vez de un error 500.
  let items: Recommendation[] = [];

  try {
    const response =
      type === "movie"
        ? await discoverMovies(filters)
        : await discoverTV(filters);

    items = (response.results ?? [])
      .slice(0, RESULTS_LIMIT)
      .map((item) => mapRecommendation(item));
  } catch (error) {
    console.error(
      `No se pudo cargar el catálogo de ${type}/${genre.key}/${platform.key}:`,
      error
    );
  }

  return { genre, platform, items };
}
