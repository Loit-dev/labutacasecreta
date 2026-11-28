import type { Metadata } from "next";

import BackLink from "@/components/layout/BackLink";
import PosterWall from "@/components/layout/PosterWall";
import CommunityWrappedScreen from "@/components/wrapped/CommunityWrappedScreen";
import { SITE_NAME } from "@/lib/site";

const title = "La comunidad, resumida";
const description = `El Resumen Anual de toda la comunidad de ${SITE_NAME}: lo que ha visto todo el mundo este año, sumando todas las cuentas.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/resumen-comunidad" },
};

export default function ResumenComunidadPage() {
  return (
    <>
      <PosterWall />

      <main
        id="contenido-resumen-comunidad"
        className="relative flex justify-center px-4 py-4 md:px-6 md:pb-4 md:pt-10"
      >
        <section
          className="
            relative
            z-30
            w-full
            max-w-lg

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

          <div className="text-center">
            <h1 className="marquee-font text-3xl text-white">
              Resumen Anual de la comunidad
            </h1>

            <p className="mt-1 text-sm text-zinc-400">
              Todo {SITE_NAME}, junto en un solo resumen.
            </p>
          </div>

          <div className="mt-5">
            <CommunityWrappedScreen year={new Date().getFullYear()} />
          </div>
        </section>
      </main>
    </>
  );
}
