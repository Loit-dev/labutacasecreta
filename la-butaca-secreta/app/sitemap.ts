import type { MetadataRoute } from "next";

import { catalogParams } from "@/lib/catalog";
import { logError } from "@/lib/log";
import { SITE_URL } from "@/lib/site";
import { discoverTrending } from "@/lib/tmdb/api";

// Igual que las páginas de catálogo: generado a demanda y cacheado
// 12h. Sin esto, cada rastreo de Google dispararía una llamada a TMDb
// (vía trendingTitlePages) solo para construir el sitemap.
export const revalidate = 43200;

/**
 * Fichas de /pelicula/[id] y /serie/[id] a incluir en el sitemap.
 *
 * No hay una lista cerrada de ids (se generan a demanda, ver comentario
 * en app/pelicula/[id]/page.tsx), así que en vez de listarlas todas
 * usamos lo que más se está viendo en TMDb ahora mismo: son las fichas
 * con más probabilidad de traer búsquedas, y así Google las encuentra
 * sin depender solo de que las vaya descubriendo por enlaces internos.
 *
 * Si TMDb falla (token ausente en local, caída puntual...) se registra
 * y el sitemap sigue adelante sin esas entradas, igual que
 * resolveCanon en lib/canonServer.ts.
 */
async function trendingTitlePages(): Promise<
  { path: string; priority: number; changeFrequency: "daily" }[]
> {
  try {
    const [movies, tv] = await Promise.all([
      discoverTrending("movie"),
      discoverTrending("tv"),
    ]);

    const moviePages = movies.results.map((movie) => ({
      path: `/pelicula/${movie.id}`,
      priority: 0.4,
      changeFrequency: "daily" as const,
    }));

    const tvPages = tv.results.map((show) => ({
      path: `/serie/${show.id}`,
      priority: 0.4,
      changeFrequency: "daily" as const,
    }));

    return [...moviePages, ...tvPages];
  } catch (error) {
    logError("sitemap.trending", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Cuándo se generó este sitemap (el sitio se despliega en cada
  // cambio, así que coincide con la última vez que algo cambió de
  // verdad). No hace falta una fecha por página: no hay forma fiable
  // de saber cuándo cambió el contenido de cada una sin más
  // infraestructura, y una fecha inventada sería peor que ninguna.
  const lastModified = new Date();

  const pages = [
    { path: "", priority: 1, changeFrequency: "monthly" as const },
    { path: "/hoy", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/buscar", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/lista/canon", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/lista/top", priority: 0.5, changeFrequency: "weekly" as const },
    {
      path: "/privacidad",
      priority: 0.2,
      changeFrequency: "monthly" as const,
    },
    {
      path: "/aviso-legal",
      priority: 0.2,
      changeFrequency: "monthly" as const,
    },
  ];

  // Páginas SEO de género+plataforma (/pelis/terror/netflix,
  // /series/comedia/prime...): mismo número de combinaciones para
  // pelis y series. Su catálogo subyacente se mueve más que una
  // página legal, así que avisamos a los rastreadores con más
  // frecuencia.
  const catalogPages = catalogParams().flatMap(({ genero, plataforma }) => [
    {
      path: `/pelis/${genero}/${plataforma}`,
      priority: 0.5,
      changeFrequency: "weekly" as const,
    },
    {
      path: `/series/${genero}/${plataforma}`,
      priority: 0.5,
      changeFrequency: "weekly" as const,
    },
  ]);

  const titlePages = await trendingTitlePages();

  return [...pages, ...catalogPages, ...titlePages].map(
    ({ path, priority, changeFrequency }) => ({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency,
      priority,
    })
  );
}
