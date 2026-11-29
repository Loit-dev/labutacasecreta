import type { Metadata } from "next";

import AccountScreen from "@/components/account/AccountScreen";
import ChristmasLights from "@/components/layout/ChristmasLights";
import PosterWall from "@/components/layout/PosterWall";
import { SITE_NAME } from "@/lib/site";

const title = "Mi cuenta";
const description = `Tu perfil en ${SITE_NAME}: tu resumen, tu diario de pelis y series vistas, tus listas y tus pendientes.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/mi-cuenta" },
  robots: { index: false },
};

export default function MiCuentaPage() {
  return (
    <>
      <PosterWall />

      <main
        id="contenido-cuenta"
        className="relative flex justify-center px-4 py-4 md:px-6 md:pb-4 md:pt-10"
      >
        {/* Misma guirnalda que en la portada (Conversation.tsx): un
            envoltorio sin overflow-hidden para que el cable pueda
            colgar por encima del borde de la caja sin recortarse. */}
        <div className="relative w-full max-w-4xl">
          <ChristmasLights />

          <section
            className="
              relative
              z-30
              w-full
              overflow-hidden

              rounded-3xl

              border
              border-white/20

              bg-black/5
              md:bg-black/15
              lg:bg-black/30

              shadow-2xl

              backdrop-blur-sm
              md:backdrop-blur-xl
              lg:backdrop-blur-2xl
            "
          >
            <AccountScreen />
          </section>
        </div>
      </main>
    </>
  );
}
