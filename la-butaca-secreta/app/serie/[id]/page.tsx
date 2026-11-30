import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BackLink from "@/components/layout/BackLink";
import PosterWall from "@/components/layout/PosterWall";
import TitlePageBody from "@/components/title/TitlePageBody";
import { SITE_NAME } from "@/lib/site";
import {
  breadcrumbStructuredData,
  jsonLdScript,
  titleStructuredData,
} from "@/lib/structuredData";
import { getTitleDetails } from "@/lib/tmdb/shared";
import { getProductionTrivia } from "@/lib/wikipedia";

// No se pre-generan en el build (no hay una lista cerrada de ids):
// se generan a demanda en la primera visita y se cachean 6h (21600 s,
// literal: Next.js analiza este export de forma estática y una
// expresión calculada rompe el build con "Invalid segment
// configuration export detected").
export const revalidate = 21600;

type Params = { id: string };

async function loadShow(idParam: string) {
  const id = Number(idParam);

  if (!Number.isInteger(id) || id <= 0) return null;

  return getTitleDetails("tv", id);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const show = await loadShow(id);

  if (!show) return {};

  const title = `${show.title}${show.year ? ` (${show.year})` : ""} — dónde verla, sinopsis y reparto`;
  const description =
    show.overview ||
    `Dónde ver ${show.title}, nota, reparto y más, en ${SITE_NAME}.`;
  const url = `/serie/${id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: show.poster ? [show.poster] : undefined,
    },
    twitter: {
      title,
      description,
      images: show.poster ? [show.poster] : undefined,
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const show = await loadShow(id);

  if (!show) notFound();

  // Si Wikipedia no tiene nada aprovechable, trivia es null y la
  // ficha sencillamente no muestra el bloque de curiosidades (igual
  // que en /pelicula/[id]).
  const trivia = await getProductionTrivia(show.title, show.year);
  const url = `/serie/${id}`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            titleStructuredData("tv", show, url)
          ),
        }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbStructuredData([
              { name: "Inicio", path: "/" },
              { name: show.title, path: url },
            ])
          ),
        }}
      />

      <PosterWall />

      <main
        id="contenido-ficha"
        className="relative flex justify-center px-4 py-4 md:px-6 md:pb-4 md:pt-10"
      >
        <section
          className="
            relative
            z-30
            w-full
            max-w-3xl

            rounded-3xl

            border
            border-white/20

            bg-black/5
            md:bg-black/15
            lg:bg-black/30

            px-5
            py-6
            md:px-8
            md:py-10

            shadow-2xl

            backdrop-blur-sm
            md:backdrop-blur-xl
            lg:backdrop-blur-2xl
          "
        >
          <BackLink />

          <TitlePageBody type="tv" title={show} trivia={trivia} />
        </section>
      </main>
    </>
  );
}
