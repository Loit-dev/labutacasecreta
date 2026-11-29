import { NextResponse } from "next/server";

import { resolveCanon } from "@/lib/canonServer";
import { logError } from "@/lib/log";

// La lista de 250 apenas cambia, así que se puede cachear mucho tiempo
// (igual que el resto de datos "casi fijos" de TMDb en lib/tmdb/api.ts).
// Literal, no una expresión calculada: Next.js analiza este export de
// forma estática y una expresión rompe el build (mismo motivo que en
// app/pelicula/[id]/page.tsx).
export const revalidate = 86400;

export async function GET() {
  try {
    const resolved = await resolveCanon();

    return NextResponse.json(resolved);
  } catch (error) {
    logError("canon.route", error);

    return NextResponse.json(
      { error: "No se pudo cargar El Canon." },
      { status: 500 }
    );
  }
}
