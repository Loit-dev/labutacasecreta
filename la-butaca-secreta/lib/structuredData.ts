import type { Recommendation } from "@/lib/tmdb/mapper";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * JSON-LD para que los buscadores entiendan qué es la web sin tener
 * que adivinarlo del HTML. Vivía inline en app/layout.tsx; se separa
 * aquí para tener una única fuente del contenido (y su versión ya
 * serializada, `structuredDataScript`) en vez de reconstruirlo cada
 * vez que algo necesite referenciarlo.
 */
export const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Any",
  inLanguage: "es-ES",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
  },
};

export const structuredDataScript = JSON.stringify(
  structuredData
);

/**
 * Serializa un objeto para un <script type="application/ld+json">
 * dangerouslySetInnerHTML. A diferencia del JSON-LD fijo de arriba,
 * los de abajo incluyen texto que viene de TMDb (sinopsis, títulos):
 * no es contenido de nuestro usuario, pero tampoco es nuestro, así
 * que un "</script>" literal en esa sinopsis podría cerrar la
 * etiqueta antes de tiempo. Escapar "<" como < lo neutraliza sin
 * tocar el JSON en sí.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * JSON-LD de Movie/TVSeries para /pelicula/[id] y /serie/[id], con
 * aggregateRating: es lo que le permite a Google mostrar estrellas de
 * nota en el resultado de búsqueda (rich result), el tipo de mejora
 * de posicionamiento con más impacto visual en el SERP para fichas de
 * contenido. Solo se incluye aggregateRating si hay votos de verdad
 * (ratingCount > 0): Google penaliza el marcado si no se corresponde
 * con valoraciones reales visibles en la página, y TitlePageBody ya
 * muestra esta misma nota (ver "X,X" junto al año).
 */
export function titleStructuredData(
  type: "movie" | "tv",
  title: Recommendation,
  url: string
) {
  return {
    "@context": "https://schema.org",
    "@type": type === "movie" ? "Movie" : "TVSeries",
    name: title.title,
    url: `${SITE_URL}${url}`,
    image: title.poster || undefined,
    description: title.overview || undefined,
    datePublished: title.releaseDate || undefined,
    genre: title.genres.length ? title.genres : undefined,
    duration:
      title.runtime > 0
        ? `PT${title.runtime}M`
        : undefined,
    actor: title.castMembers.slice(0, 5).map((actor) => ({
      "@type": "Person",
      name: actor.name,
    })),
    director:
      type === "movie" && title.director
        ? { "@type": "Person", name: title.director.name }
        : undefined,
    aggregateRating:
      title.voteCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: title.rating,
            ratingCount: title.voteCount,
            bestRating: 10,
            worstRating: 0,
          }
        : undefined,
  };
}

/**
 * JSON-LD Person para /actor/[id] y /director/[id]: mismo objetivo que
 * titleStructuredData pero para fichas de persona. `jobTitle` distingue
 * ambas rutas (un mismo id de TMDb puede tener página de actor y de
 * director si la persona hace ambas cosas).
 */
export function personStructuredData(
  person: { id: number; name: string; photo: string | null },
  jobTitle: "Actor" | "Director",
  url: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: person.name,
    url: `${SITE_URL}${url}`,
    image: person.photo || undefined,
    jobTitle,
  };
}

/**
 * JSON-LD BreadcrumbList: ayuda a Google a entender la jerarquía del
 * sitio (y a veces sustituye la URL en el SERP por la ruta de
 * migas). `items` va de la raíz a la página actual, sin incluir el
 * propio dominio en `item` del último elemento si no tiene enlace
 * (normalmente sí lo tiene, pero el último puede omitir `item`).
 */
export function breadcrumbStructuredData(
  items: { name: string; path: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
