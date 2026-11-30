/**
 * "Clásicos navideños": lista oficial de películas navideñas, con el
 * mismo patrón que "El Canon" (data/canon/canon250.ts) — selección
 * propia (no es la lista oficial de ningún sitio), hecha a mano
 * buscando representar varias décadas (de los años 40 a hoy) y no
 * solo Hollywood, aunque el género esté dominado por EE. UU. y Reino
 * Unido. 40 títulos, pensada para acompañar diciembre, no para ser
 * exhaustiva.
 *
 * Mismo formato que `CanonEntry` a propósito: así se puede reutilizar
 * toda la infraestructura de El Canon (resolución contra TMDb,
 * `fromCanon`/`CanonLike` en lib/lists/shared.ts) sin tocar sus
 * archivos — ver app/api/navidad/route.ts, que es una copia casi
 * literal de app/api/canon/route.ts con esta lista en vez de la otra.
 *
 * `query` es el título por el que se busca en TMDb (normalmente el
 * título en español más conocido). `year` ayuda a desambiguar
 * remakes (dos "Milagro en la calle 34" y dos adaptaciones de "Cuento
 * de Navidad"/"El Grinch" en esta misma lista). `decade` siempre
 * coincide con `year` (década a la que pertenece el año) — no se usa
 * como filtro en ningún sitio hoy (la página pública /lista/navidad
 * no filtra por década, a diferencia de "Mi cuenta → El Canon"), pero
 * se guarda igual por si hace falta más adelante y para que el tipo
 * coincida exactamente con `CanonEntry`.
 */

export type ChristmasEntry = {
  title: string;
  query: string;
  year: number;
  decade: number;
  director: string;
  country: string;
};

export const CHRISTMAS_MOVIES: ChristmasEntry[] = [
  // Orden a propósito: 80s/90s primero (lo que pide el usuario para
  // la portada de la lista — no son las más viejas, pero sí las más
  // reconocibles/nostálgicas para la mayoría), el resto de décadas
  // después en el mismo orden relativo que antes.

  // --- 1980s ---
  { title: "Entre pillos anda el juego", query: "Entre pillos anda el juego", year: 1983, decade: 1980, director: "John Landis", country: "Estados Unidos" },
  { title: "Historias de Navidad", query: "Historias de Navidad", year: 1983, decade: 1980, director: "Bob Clark", country: "Estados Unidos" },
  { title: "Gremlins", query: "Gremlins", year: 1984, decade: 1980, director: "Joe Dante", country: "Estados Unidos" },
  { title: "Los fantasmas atacan al jefe", query: "Los fantasmas atacan al jefe", year: 1988, decade: 1980, director: "Richard Donner", country: "Estados Unidos" },
  { title: "Jungla de cristal", query: "Jungla de cristal", year: 1988, decade: 1980, director: "John McTiernan", country: "Estados Unidos" },
  { title: "Vacaciones de Navidad", query: "Vacaciones de Navidad", year: 1989, decade: 1980, director: "Jeremiah S. Chechik", country: "Estados Unidos" },

  // --- 1990s ---
  { title: "Eduardo Manostijeras", query: "Eduardo Manostijeras", year: 1990, decade: 1990, director: "Tim Burton", country: "Estados Unidos" },
  { title: "Solo en casa", query: "Solo en casa", year: 1990, decade: 1990, director: "Chris Columbus", country: "Estados Unidos" },
  { title: "Los Teleñecos: cuento de Navidad", query: "Los Teleñecos: cuento de Navidad", year: 1992, decade: 1990, director: "Brian Henson", country: "Estados Unidos" },
  { title: "Solo en casa 2: perdido en Nueva York", query: "Solo en casa 2: perdido en Nueva York", year: 1992, decade: 1990, director: "Chris Columbus", country: "Estados Unidos" },
  { title: "Batman vuelve", query: "Batman vuelve", year: 1992, decade: 1990, director: "Tim Burton", country: "Estados Unidos" },
  // query sin "La": en TMDb el título en español es literalmente
  // "Pesadilla antes de Navidad" — con el artículo delante, la
  // búsqueda no encontraba nada y la ficha se quedaba sin póster.
  { title: "La pesadilla antes de Navidad", query: "Pesadilla antes de Navidad", year: 1993, decade: 1990, director: "Henry Selick", country: "Estados Unidos" },
  { title: "Milagro en la calle 34 (1994)", query: "Milagro en la calle 34", year: 1994, decade: 1990, director: "Les Mayfield", country: "Estados Unidos" },
  { title: "Santa Cláusula", query: "Santa Cláusula", year: 1994, decade: 1990, director: "John Pasquin", country: "Estados Unidos" },
  { title: "Un padre en apuros", query: "Un padre en apuros", year: 1996, decade: 1990, director: "Brian Levant", country: "Estados Unidos" },

  // --- 1940s ---
  { title: "El bazar de las sorpresas", query: "El bazar de las sorpresas", year: 1940, decade: 1940, director: "Ernst Lubitsch", country: "Estados Unidos" },
  // query real en TMDb: "Holiday Inn" está catalogada ahí con el
  // título español "Quince días de placer", no con el nuestro.
  { title: "Posada para las Navidades", query: "Quince días de placer", year: 1942, decade: 1940, director: "Mark Sandrich", country: "Estados Unidos" },
  { title: "Cita en San Luis", query: "Cita en San Luis", year: 1944, decade: 1940, director: "Vincente Minnelli", country: "Estados Unidos" },
  { title: "Qué bello es vivir", query: "Qué bello es vivir", year: 1946, decade: 1940, director: "Frank Capra", country: "Estados Unidos" },
  { title: "Milagro en la calle 34", query: "Milagro en la calle 34", year: 1947, decade: 1940, director: "George Seaton", country: "Estados Unidos" },

  // --- 1950s ---
  { title: "Cuento de Navidad", query: "Cuento de Navidad", year: 1951, decade: 1950, director: "Brian Desmond Hurst", country: "Reino Unido" },
  // "Blanca Navidad" en TMDb es otra película (2013, sin relación).
  // El clásico de 1954 está catalogado ahí como "Navidades blancas":
  // con nuestro query salía la ficha equivocada en vez de sin póster.
  { title: "Blanca Navidad", query: "Navidades blancas", year: 1954, decade: 1950, director: "Michael Curtiz", country: "Estados Unidos" },

  // --- 1970s ---
  { title: "Scrooge", query: "Scrooge", year: 1970, decade: 1970, director: "Ronald Neame", country: "Reino Unido" },

  // --- 2000s ---
  { title: "El Grinch", query: "El Grinch", year: 2000, decade: 2000, director: "Ron Howard", country: "Estados Unidos" },
  // query real en TMDb: "Bad Santa" no tiene título en español ahí.
  { title: "Un Santa muy gamberro", query: "Bad Santa", year: 2003, decade: 2000, director: "Terry Zwigoff", country: "Estados Unidos" },
  { title: "Love Actually", query: "Love Actually", year: 2003, decade: 2000, director: "Richard Curtis", country: "Reino Unido" },
  { title: "Elf", query: "Elf", year: 2003, decade: 2000, director: "Jon Favreau", country: "Estados Unidos" },
  { title: "Polar Express", query: "Polar Express", year: 2004, decade: 2000, director: "Robert Zemeckis", country: "Estados Unidos" },
  { title: "Vacaciones", query: "Vacaciones", year: 2006, decade: 2000, director: "Nancy Meyers", country: "Estados Unidos" },
  // "Cuatro Navidades" en TMDb solo hace match con una peli distinta
  // de 2017 ("Cuatro navidades y una boda"). "Four Christmases"
  // (2008, la nuestra) está catalogada ahí como "Como en casa en
  // ningún sitio".
  { title: "Cuatro Navidades", query: "Como en casa en ningún sitio", year: 2008, decade: 2000, director: "Seth Gordon", country: "Estados Unidos" },
  { title: "Cuento de Navidad (2009)", query: "Cuento de Navidad", year: 2009, decade: 2000, director: "Robert Zemeckis", country: "Estados Unidos" },

  // --- 2010s ---
  // query real en TMDb: "Arthur Christmas" está catalogada con su
  // título español completo, "Arthur Christmas: Operación regalo".
  { title: "El hijo de Papá Noel", query: "Arthur Christmas: Operación regalo", year: 2011, decade: 2010, director: "Sarah Smith", country: "Reino Unido" },
  // query real en TMDb: "The Night Before" (2015, la nuestra) está
  // catalogada como "Los tres reyes malos" — con nuestro query no
  // aparecía entre los resultados.
  { title: "La última nochebuena", query: "Los tres reyes malos", year: 2015, decade: 2010, director: "Jonathan Levine", country: "Estados Unidos" },
  { title: "Carol", query: "Carol", year: 2015, decade: 2010, director: "Todd Haynes", country: "Estados Unidos" },
  { title: "Krampus", query: "Krampus", year: 2015, decade: 2010, director: "Michael Dougherty", country: "Estados Unidos" },
  // query real en TMDb: "The Christmas Chronicles" está catalogada
  // como "Crónicas de Navidad" (no "navideñas").
  { title: "Crónicas navideñas", query: "Crónicas de Navidad", year: 2018, decade: 2010, director: "Clay Kaytis", country: "Estados Unidos" },
  { title: "El Grinch (2018)", query: "El Grinch", year: 2018, decade: 2010, director: "Yarrow Cheney", country: "Estados Unidos" },
  { title: "El Cascanueces y los cuatro reinos", query: "El Cascanueces y los cuatro reinos", year: 2018, decade: 2010, director: "Lasse Hallström", country: "Estados Unidos" },
  { title: "Klaus", query: "Klaus", year: 2019, decade: 2010, director: "Sergio Pablos", country: "España" },
  { title: "Last Christmas", query: "Last Christmas", year: 2019, decade: 2010, director: "Paul Feig", country: "Reino Unido" },
];
