import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ActorPageBody from "@/components/actor/ActorPageBody";
import BackLink from "@/components/layout/BackLink";
import PosterWall from "@/components/layout/PosterWall";
import { SITE_NAME } from "@/lib/site";
import {
  breadcrumbStructuredData,
  jsonLdScript,
  personStructuredData,
} from "@/lib/structuredData";
import { getActorDetails } from "@/lib/tmdb/shared";

// No se pre-generan en el build (no hay una lista cerrada de ids):
// se generan a demanda en la primera visita y se cachean 6h (21600 s,
// literal: Next.js analiza este export de forma estática y una
// expresión calculada rompe el build con "Invalid segment
// configuration export detected").
export const revalidate = 21600;

type Params = { id: string };

async function loadActor(idParam: string) {
  const id = Number(idParam);

  if (!Number.isInteger(id) || id <= 0) return null;

  return getActorDetails(id);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const actor = await loadActor(id);

  if (!actor) return {};

  const title = `${actor.name} — películas y series en las que aparece`;
  const description = `Todo lo que ha hecho ${actor.name} y dónde verlo, en ${SITE_NAME}.`;
  const url = `/actor/${id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: actor.photo ? [actor.photo] : undefined,
    },
    twitter: { title, description },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const actor = await loadActor(id);

  if (!actor) notFound();

  const url = `/actor/${id}`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(personStructuredData(actor, "Actor", url)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbStructuredData([
              { name: "Inicio", path: "/" },
              { name: actor.name, path: url },
            ])
          ),
        }}
      />

      <PosterWall />

      <main
        id="contenido-actor"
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

          <ActorPageBody actor={actor} />
        </section>
      </main>
    </>
  );
}
