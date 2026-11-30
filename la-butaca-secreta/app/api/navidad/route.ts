import { NextResponse } from "next/server";

import { resolveNavidad } from "@/lib/christmasServer";
import { logError } from "@/lib/log";

/**
 * Copia casi literal de app/api/canon/route.ts (misma estructura,
 * misma caché de 24h): resuelve data/christmas/christmasMovies.ts con
 * resolveNavidad (lib/christmasServer.ts), que app/lista/[id]/page.tsx
 * también llama directamente para no depender de esta ruta al
 * renderizar /lista/navidad en el servidor.
 */

// La lista apenas cambia (es editorial, no un dato en vivo), así que
// se puede cachear mucho tiempo, igual que /api/canon. Literal, no una
// expresión calculada: Next.js analiza este export de forma estática.
export const revalidate = 86400;

export async function GET() {
  try {
    const resolved = await resolveNavidad();

    return NextResponse.json(resolved);
  } catch (error) {
    logError("navidad.route", error);

    return NextResponse.json(
      { error: "No se pudo cargar la lista de películas navideñas." },
      { status: 500 }
    );
  }
}
