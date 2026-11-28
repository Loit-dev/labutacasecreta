import type { Metadata } from "next";

import CommunityWrappedScreen from "@/components/wrapped/CommunityWrappedScreen";
import { SITE_NAME } from "@/lib/site";

const title = "La comunidad, resumida";
const description = `El Resumen Anual de toda la comunidad de ${SITE_NAME}: lo que ha visto todo el mundo este año, sumando todas las cuentas.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/resumen-comunidad" },
};

/**
 * "Deberia verse el wraped a pantalla completa": CommunityWrappedScreen
 * ahora se muestra entero dentro de un portal a pantalla completa
 * (igual que el Resumen personal, WrappedScreen.tsx), con su propio
 * título/subtítulo y el "← Volver" dentro — esta página ya no pone
 * nada alrededor (ni PosterWall ni la tarjeta con el título, que
 * antes vivían aquí).
 */
export default function ResumenComunidadPage() {
  return <CommunityWrappedScreen year={new Date().getFullYear()} />;
}
