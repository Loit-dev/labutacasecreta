import { NextResponse } from "next/server";

import {
  fetchCommunityCanonRanking,
  fetchCommunityWrappedStats,
} from "@/lib/supabase/communityWrapped";

// Literal (ver app/api/canon/route.ts): Next.js analiza este export de
// forma estática. Igual que COMMUNITY_WRAPPED_REVALIDATE en
// lib/supabase/communityWrapped.ts — sin parámetros (siempre "el año
// en curso", como el resto de esta ruta) para que siga siendo
// estática y cacheable: un parámetro de la petición (searchParams,
// cookies...) forzaría a Next.js a tratarla como dinámica y perder la
// caché que es justo el objetivo de esta ruta.
export const revalidate = 600;

/**
 * Resumen Anual de la comunidad (/resumen-comunidad), cacheado: antes
 * CommunityWrappedScreen.tsx pedía esto en vivo a Supabase desde el
 * navegador en cada visita (8 consultas que agregan TODA la tabla
 * `watched`, sin caché alguna) — con esta ruta, Vercel reutiliza la
 * misma respuesta durante COMMUNITY_WRAPPED_REVALIDATE segundos para
 * cualquiera que visite la página, igual que ya hace /api/listas.
 */
export async function GET() {
  const year = new Date().getFullYear();

  const [stats, canonTop] = await Promise.all([
    fetchCommunityWrappedStats(year),
    fetchCommunityCanonRanking(year),
  ]);

  return NextResponse.json(
    { stats, canonTop },
    {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    }
  );
}
