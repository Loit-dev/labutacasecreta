import Image from "next/image";
import Link from "next/link";
import AccountStatus from "./AccountStatus";
import InstagramIconLink from "./InstagramIconLink";
import InstallButton from "./InstallButton";
import { CATALOG_GENRES } from "@/lib/catalog";

export default function Footer() {
  return (
    <footer className="relative z-30 mx-auto w-full max-w-4xl px-6 pb-8 pt-0 text-center md:pt-2 text-xs leading-relaxed text-zinc-400">
      <InstallButton />

      {/* Antes del footer, estas 40 páginas de género+plataforma solo
          se enlazaban entre sí (una vez ya estabas dentro de una):
          nada en el sitio las enlazaba desde fuera, así que Google no
          les pasaba apenas autoridad desde la portada (señal real de
          posicionamiento, confirmada al revisar Search Console).
          Netflix es la plataforma más buscada, así que basta con
          entrar a la matriz por ahí: cada página de catálogo ya
          enlaza al resto de géneros y plataformas (ver
          CatalogPageBody.tsx), así que desde aquí se llega a las 40. */}
      <nav
        aria-label="Explorar por género"
        className="mx-auto mb-4 max-w-2xl space-y-1 border-b border-zinc-800 pb-4 text-left"
      >
        <p>
          <span className="mr-2 text-zinc-500">Películas en Netflix:</span>

          {CATALOG_GENRES.map((genre) => (
            <Link
              key={genre.slug}
              href={`/pelis/${genre.slug}/netflix`}
              className="mr-3 underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {genre.label}
            </Link>
          ))}
        </p>

        <p>
          <span className="mr-2 text-zinc-500">Series en Netflix:</span>

          {CATALOG_GENRES.map((genre) => (
            <Link
              key={genre.slug}
              href={`/series/${genre.slug}/netflix`}
              className="mr-3 underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {genre.label}
            </Link>
          ))}
        </p>
      </nav>

      <div className="mb-2 flex items-center justify-center gap-3">
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="The Movie Database (TMDb)"
          className="inline-block opacity-80 transition-opacity hover:opacity-100"
        >
          <Image
            src="/tmdb-logo.svg"
            alt="Logo de TMDb"
            width={273}
            height={36}
            unoptimized
            className="h-4 w-auto"
          />
        </a>

        <InstagramIconLink />
      </div>

      <p className="text-justify">
        Datos de películas y series:{" "}
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          TMDb
        </a>
        {" · "}Disponibilidad en plataformas:{" "}
        <a
          href="https://www.justwatch.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          JustWatch
        </a>
      </p>

      <p className="mt-1 text-justify">
        This product uses the TMDB API but is not endorsed or certified by
        TMDB. Este producto usa la API de TMDb, pero TMDb ni lo respalda ni
        lo certifica.
      </p>

      <AccountStatus />

      <p className="mt-2">
        <Link
          href="/privacidad"
          className="underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Privacidad
        </Link>
        {" · "}
        <Link
          href="/aviso-legal"
          className="underline-offset-2 hover:text-zinc-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Aviso legal
        </Link>
      </p>
    </footer>
  );
}
