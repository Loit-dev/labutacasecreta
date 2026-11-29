// Tipo compartido entre app/api/navidad/route.ts (que lo produce,
// resolviendo data/christmas/christmasMovies.ts contra TMDb) y
// cualquier componente cliente que lo consuma (ListsFeed.tsx,
// ListPage.tsx) — en un sitio aparte para no importar un route
// handler del servidor desde un componente cliente. Mismo patrón
// exacto que lib/canon.ts para El Canon.
export type ChristmasResult = {
  title: string;
  year: number;
  decade: number;
  director: string;
  country: string;
  tmdbId: number | null;
  poster: string | null;
  rating: number;
};
