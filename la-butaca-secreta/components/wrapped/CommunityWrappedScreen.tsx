"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { useAuth } from "@/hooks/useAuth";
import { useWrappedCastHighlights } from "@/hooks/useWrappedCastHighlights";
import { track } from "@/lib/analytics";
import { posterSource } from "@/lib/share";
import { recordShareEvent } from "@/lib/supabase/achievements";
import type {
  CommunityCanonPick,
  CommunityWrappedStats,
} from "@/lib/supabase/communityWrapped";
import type { GenreShare } from "@/lib/wrapped";
import { createWrappedShareImage } from "@/lib/wrappedShareImage";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import {
  ChevronIcon,
  FireIcon,
  GemIcon,
  PersonIcon,
  ShareIcon,
} from "@/components/icons/Icons";

/**
 * Resumen Anual de la comunidad: el "wrapped" al que ahora lleva el
 * ticket de la portada (WrappedTicket.tsx), con datos agregados de
 * TODOS los usuarios juntos, no de una cuenta — por eso es una página
 * pública (app/resumen-comunidad/page.tsx, sin login) y no un diálogo
 * modal como el Resumen personal (components/wrapped/WrappedScreen.tsx,
 * que sigue intacto y es al que esta pantalla manda a la gente al
 * final, con el botón "¿Has visto el tuyo?").
 *
 * Mismo lenguaje visual que WrappedScreen (tarjetas de cristal, texto
 * marquesina enorme, tarjeta final con imagen para compartir).
 *
 * Segunda ronda (a petición explícita, con 4 screenshots del Resumen
 * personal como referencia): "Los generos en vez de tres barras que
 * sea un grafico lineal (los que parecen montañas) donde salgan todos
 * los géneros y quiero todas estas tarjetas pero con los dstos de toda
 * la comunidad y todos esas fotos en las tarjetas de comparir imagen".
 * Ahora sí hay equivalentes agregados con sentido para todo lo que
 * pidió, aclarados con AskUserQuestion antes de construirlos:
 * - Género: gráfico de "montañas" (GenreMountainChart, más abajo) con
 *   TODOS los géneros de la comunidad, no solo el top 3 (community_
 *   top_genres ya no recorta a 5 filas, ver la migración ampliada).
 * - El Canon: "las más vistas de esa lista" (respuesta libre del
 *   usuario, no una de las opciones ofrecidas) — ranking de los
 *   títulos de data/canon/canon250.ts más vistos por la comunidad
 *   este año (fetchCommunityCanonRanking).
 * - Joya oculta: "mejor valorada, poco vista" — se reutiliza tal cual
 *   pickTrendyAndHiddenGem (lib/wrappedExtras.ts), la misma función
 *   que usa el Resumen personal, sobre candidatos agregados de toda
 *   la comunidad (community_title_ratings).
 * - Repetiste con ellos (actor/director): se reutiliza el mismo hook
 *   que el Resumen personal (useWrappedCastHighlights), pero con los
 *   50 títulos más vistos por la COMUNIDAD en vez de los de una
 *   cuenta — sigue respetando el límite de /api/credits.
 * - Cifras: se añaden histograma mensual y racha más larga (de
 *   actividad de cualquier cuenta, no de una sola), agregados.
 */

const CARD =
  "rounded-3xl border border-white/10 bg-black/60 p-5 backdrop-blur-md";

const DISPLAY_TRACKING = { letterSpacing: "0.01em" } as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-bold uppercase tracking-widest text-amber-300">
      {children}
    </p>
  );
}

type Slide = { id: string; node: React.ReactNode };

type PaperScheme = { glowA: string; glowB: string };

const GIFT_WRAPS: Record<string, PaperScheme> = {
  portada: { glowA: "rgba(220,38,38,0.3)", glowB: "rgba(251,191,36,0.16)" },
  total: { glowA: "rgba(251,191,36,0.28)", glowB: "rgba(220,38,38,0.16)" },
  genero: { glowA: "rgba(59,130,246,0.26)", glowB: "rgba(21,128,61,0.18)" },
  progreso: { glowA: "rgba(168,85,247,0.26)", glowB: "rgba(234,88,12,0.14)" },
  descubriste: { glowA: "rgba(234,88,12,0.3)", glowB: "rgba(59,130,246,0.16)" },
  logros: { glowA: "rgba(234,88,12,0.3)", glowB: "rgba(21,128,61,0.14)" },
  cta: { glowA: "rgba(15,118,110,0.3)", glowB: "rgba(251,191,36,0.14)" },
  final: { glowA: "rgba(220,38,38,0.3)", glowB: "rgba(251,191,36,0.18)" },
};

/**
 * Gráfico de líneas con TODOS los géneros de la comunidad, a petición
 * explícita. No hay ningún componente de gráficos en el resto de la
 * web que reutilizar (solo iconos decorativos en SVG), así que es
 * dibujado a mano con SVG, sin librería.
 *
 * Cuarta ronda (a petición explícita, "sabes cómo se hace una
 * gráfica: una línea horizontal abajo donde se ven los géneros, una
 * vertical con los valores y luego una línea que va marcando los
 * valores de cada género"): eje X de verdad, no solo una curva suelta.
 * - Eje X (horizontal, abajo): un género por punto, con su nombre
 *   como etiqueta, inclinado (si no, con 15-20 géneros reales se
 *   solapan los nombres).
 * - La línea: recta entre cada punto consecutivo (no la curva suave
 *   de la versión anterior), con el área bajo ella muy tenue, igual
 *   que antes.
 *
 * Quinta ronda (a petición explícita, "puedes quitar el vertical, el
 * número exacto no nos interesa en el gráfico, simplemente saber los
 * 3 más altos, que no hace falta que estén juntos"): se quita el eje
 * Y (líneas de valor exacto) — la altura relativa de la curva ya
 * comunica quién va primero sin necesidad de leer un número — y en
 * su lugar los 3 puntos más altos se resaltan directamente sobre la
 * curva, sea cual sea su posición en el eje X (no tienen por qué
 * quedar unos al lado de otros).
 *
 * Sexta ronda (a petición explícita, tres ajustes):
 * 1. "Aventura no se ve en el gráfico": con el eje Y fuera,
 *    `marginLeft` había bajado a un margen mínimo (6) que no dejaba
 *    sitio a la etiqueta inclinada del PRIMER género (el más visto,
 *    pegada al borde izquierdo) — con -60° de giro, el texto se sale
 *    del `viewBox` por la izquierda y queda invisible. Vuelve a subir
 *    lo justo para que quepa.
 * 2. "Usa colores de la web, no azul o amarillo": la curva y el área
 *    pasan del azul/ámbar genéricos a los colores que ya usa el resto
 *    de la web para gráficos (el mismo naranja/dorado de la línea de
 *    "Vistas en los últimos 14 días" del Resumen personal,
 *    lib/summaryImage.ts) en vez de un azul suelto sin relación con
 *    el resto de la interfaz.
 * 3. "Mezcla los valores para que haya distintos picos, no una
 *    línea": antes los géneros iban en orden estricto de más a menos
 *    visto, así que la curva era una simple rampa descendente (una
 *    sola "colina"). Primer intento: intercalar alto/bajo uno a uno,
 *    pero a petición explícita ("ordénalos de forma orgánica, que no
 *    parezca una sierra: un pico, luego un llano, un poco de curva,
 *    otro pico") eso quedaba demasiado regular — alternar CADA punto
 *    produce justo el efecto de dientes de sierra que no se quería.
 *    `organicOrder` (más abajo) reparte en BLOQUES de tamaño variable
 *    en vez de uno a uno: un bloque de 1 (un pico suelto), luego un
 *    bloque de 3-4 de los valores más bajos (un llano: como suelen
 *    estar muy juntos entre sí, se ven casi planos), luego un bloque
 *    de 2 del extremo alto (una pequeña curva ascendente/descendente),
 *    y así sucesivamente — sin perder qué género es cada punto, la
 *    etiqueta del eje X sigue yendo justo debajo de su propio punto.
 * 4. "Pon algún género más en las barras para que no esté tan
 *    vacío": ver `slides` más abajo, donde ahora el podio bajo el
 *    gráfico muestra 5 géneros en vez de 3.
 *
 * Se escala con `viewBox` sin `preserveAspectRatio="none"` (a
 * diferencia de la versión anterior) para que las etiquetas giradas
 * no salgan deformadas: el ancho se ajusta a la tarjeta y el alto
 * sigue la misma proporción siempre.
 */
function organicOrder<T>(rankedDesc: T[]): T[] {
  const n = rankedDesc.length;

  if (n <= 2) return rankedDesc;

  // Tamaños de bloque variados a propósito (ni todos iguales ni
  // estrictamente 1 a 1): así un bloque puede ser un pico suelto y el
  // siguiente un tramo más largo y llano, en vez de un diente de
  // sierra perfectamente regular.
  const CHUNK_SIZES = [1, 3, 2, 4, 1, 2, 3];

  let hi = 0;
  let lo = n - 1;
  let fromHigh = true;
  let chunkIndex = 0;
  const result: T[] = [];

  while (hi <= lo) {
    const size = CHUNK_SIZES[chunkIndex % CHUNK_SIZES.length];

    chunkIndex++;

    for (let taken = 0; taken < size && hi <= lo; taken++) {
      if (fromHigh) {
        result.push(rankedDesc[hi]);
        hi++;
      } else {
        // Se recorre el extremo bajo de atrás hacia delante (del
        // valor más pequeño hacia arriba), así que dentro de este
        // bloque los valores van subiendo poco a poco: la "curva"
        // suave que pedía, no otro escalón brusco.
        result.push(rankedDesc[lo]);
        lo--;
      }
    }

    fromHigh = !fromHigh;
  }

  return result;
}

function GenreMountainChart({ genres }: { genres: GenreShare[] }) {
  if (genres.length === 0) return null;

  const ordered = organicOrder(genres);

  const W = 340;
  const H = 190;
  const marginLeft = 22;
  const marginRight = 6;
  const marginTop = 10;
  const marginBottom = 86;

  const plotW = W - marginLeft - marginRight;
  const plotH = H - marginTop - marginBottom;
  const plotBottom = marginTop + plotH;

  const maxValue = Math.max(1, ...ordered.map((g) => g.percent));

  const xAt = (i: number) =>
    marginLeft + (ordered.length === 1 ? plotW / 2 : (i / (ordered.length - 1)) * plotW);
  const yAt = (value: number) => marginTop + plotH - (value / maxValue) * plotH;

  const points = ordered.map((g, i) => ({ x: xAt(i), y: yAt(g.percent) }));

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${plotBottom} L ${points[0].x} ${plotBottom} Z`;

  // Los 3 puntos a resaltar, por valor (no por posición: pueden caer
  // en cualquier parte del eje X, no hace falta que queden juntos).
  const topIndexes = new Set(
    ordered
      .map((g, i) => ({ i, percent: g.percent }))
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 3)
      .map(({ i }) => i)
  );

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      aria-hidden="true"
    >
      <defs>
        {/* Mismo naranja que el resto de gráficos de la web
            (lib/summaryImage.ts, drawLineChart). */}
        <linearGradient id="genreMountainFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb923c" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Eje X: línea horizontal + un nombre de género por punto */}
      <line
        x1={marginLeft}
        y1={plotBottom}
        x2={marginLeft + plotW}
        y2={plotBottom}
        stroke="rgba(255,255,255,0.25)"
        strokeWidth={1}
      />
      {ordered.map((g, i) => (
        <text
          key={g.name}
          x={xAt(i)}
          y={plotBottom + 10}
          textAnchor="end"
          fontSize={8}
          fill="#cbd5e1"
          transform={`rotate(-60, ${xAt(i)}, ${plotBottom + 10})`}
        >
          {g.name}
        </text>
      ))}

      {/* La línea de valores en sí, con el área bajo ella muy tenue */}
      <path d={areaPath} fill="url(#genreMountainFill)" />
      <path
        d={linePath}
        fill="none"
        stroke="#fb923c"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {points.map((p, i) => (
        <circle
          key={ordered[i].name}
          cx={p.x}
          cy={p.y}
          r={topIndexes.has(i) ? 4 : 2.5}
          fill={topIndexes.has(i) ? "#ef4444" : "#fb923c"}
        />
      ))}
    </svg>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);

  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/**
 * Pequeña copia de PersonAvatar/titlesLine (components/wrapped/
 * WrappedScreen.tsx): el Resumen personal es un archivo estable que
 * no se toca en esta ronda, así que en vez de extraerlas a un archivo
 * compartido (y editar ese archivo igualmente para importarlas) se
 * duplican aquí — son dos funciones pequeñas y puramente
 * presentacionales, sin lógica de negocio.
 */
function PersonAvatar({
  name,
  photoPath,
  gradient,
}: {
  name: string;
  photoPath?: string | null;
  gradient: string;
}) {
  const src = posterSource(photoPath ?? undefined);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className="h-16 w-16 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span
      className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${gradient} text-base font-bold text-white`}
    >
      {initialsOf(name) || <PersonIcon size={24} />}
    </span>
  );
}

function titlesLine(titles: string[]): string {
  const shown = titles.slice(0, 2);
  const rest = titles.length - shown.length;

  if (rest <= 0) return shown.join(" y ");

  return `${shown.join(", ")} y ${rest} más`;
}

const POSTER_THUMB_SIZES = { md: "h-20 w-14", sm: "h-12 w-8" } as const;

function PosterThumb({
  url,
  size = "md",
}: {
  url?: string;
  size?: keyof typeof POSTER_THUMB_SIZES;
}) {
  const src = posterSource(url);
  const dims = POSTER_THUMB_SIZES[size];

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className={`${dims} shrink-0 rounded-lg object-cover`}
      />
    );
  }

  return (
    <div
      className={`${dims} shrink-0 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900`}
    />
  );
}

function GiftWrapLayer({ wrap }: { wrap: PaperScheme }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(circle at top left, ${wrap.glowA}, transparent 55%), radial-gradient(circle at top right, ${wrap.glowB}, transparent 55%), rgba(5,5,5,0.7)`,
      }}
    />
  );
}

function shareText(stats: CommunityWrappedStats): string {
  const lines = [
    `${SITE_NAME}, la comunidad en ${stats.year}:`,
    `🎬 ${stats.totalWatched} títulos vistos entre ${stats.totalUsers} cuentas`,
  ];

  if (stats.topGenres[0]) {
    lines.push(`🏆 Género de la comunidad: ${stats.topGenres[0].name}`);
  }

  if (stats.topTitle) {
    lines.push(
      `🍿 Lo más visto: ${stats.topTitle.title} (${stats.topTitle.watcherCount} cuentas)`
    );
  }

  lines.push(`👉 ${SITE_URL}`);

  return lines.join("\n");
}

function siteFont(): string {
  try {
    return getComputedStyle(document.documentElement)
      .getPropertyValue("--font-manrope")
      .trim();
  } catch {
    return "";
  }
}

function buildSlides(
  stats: CommunityWrappedStats,
  canonTop: CommunityCanonPick[]
): Slide[] {
  const slides: Slide[] = [];

  slides.push({
    id: "portada",
    node: (
      <div className="flex h-full flex-col items-start justify-center gap-5">
        <Eyebrow>La comunidad · {stats.year}</Eyebrow>
        <h1
          className="marquee-font text-[56px] leading-[0.9] text-white"
          style={DISPLAY_TRACKING}
        >
          Todos juntos
          <br />
          en butaca.
        </h1>
        <p className="max-w-[28ch] text-base leading-relaxed text-zinc-300">
          Esto es lo que ha visto toda la comunidad de {SITE_NAME} en{" "}
          {stats.year}, sumando todas las cuentas.
        </p>
        <div className="flex w-full gap-3">
          <div className={`${CARD} !p-3 flex-1 text-center`}>
            <p
              className="marquee-font text-[30px] leading-none text-amber-300"
              style={DISPLAY_TRACKING}
            >
              {stats.totalWatched}
            </p>
            <p className="text-[11px] text-zinc-400">títulos</p>
          </div>
          <div className={`${CARD} !p-3 flex-1 text-center`}>
            <p
              className="marquee-font text-[30px] leading-none text-amber-300"
              style={DISPLAY_TRACKING}
            >
              {stats.totalUsers}
            </p>
            <p className="text-[11px] text-zinc-400">cuentas</p>
          </div>
          <div className={`${CARD} !p-3 flex-1 text-center`}>
            <p
              className="marquee-font truncate text-[30px] leading-none text-amber-300"
              style={DISPLAY_TRACKING}
            >
              {stats.topGenres[0]?.name ?? "—"}
            </p>
            <p className="text-[11px] text-zinc-400">género top</p>
          </div>
        </div>
        <p className="text-xs text-zinc-500">Toca los lados para avanzar →</p>
      </div>
    ),
  });

  const movieSeriesTotal = stats.movieCount + stats.seriesCount;
  const moviePercent =
    movieSeriesTotal > 0
      ? Math.round((stats.movieCount / movieSeriesTotal) * 100)
      : 0;
  const seriesPercent = movieSeriesTotal > 0 ? 100 - moviePercent : 0;

  slides.push({
    id: "total",
    node: (
      <div className="flex h-full flex-col justify-center gap-3">
        <Eyebrow>El año en cifras</Eyebrow>
        <div>
          <span
            className="marquee-font text-[100px] leading-[0.82] text-white"
            style={DISPLAY_TRACKING}
          >
            {stats.totalWatched}
          </span>
          <span className="ml-1 text-lg font-extrabold text-zinc-300">
            títulos
          </span>
        </div>
        <p className="text-sm text-zinc-300">
          {stats.movieCount} pelis · {stats.seriesCount} series · ~
          {stats.approxHours}h de pantalla (aprox), entre{" "}
          {stats.totalUsers} cuentas
        </p>

        {movieSeriesTotal > 0 && (
          <div className="flex flex-col gap-1">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="bg-red-500"
                style={{ width: `${moviePercent}%` }}
              />
              <div
                className="bg-sky-400"
                style={{ width: `${seriesPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>
                <span className="font-bold text-red-400">
                  {stats.movieCount}
                </span>{" "}
                pelis ({moviePercent}%)
              </span>
              <span>
                <span className="font-bold text-sky-300">
                  {stats.seriesCount}
                </span>{" "}
                series ({seriesPercent}%)
              </span>
            </div>
          </div>
        )}

        {stats.peakDay && (
          <div className={`${CARD} !p-3`}>
            <p className="text-xs font-bold uppercase tracking-wide text-zinc-400">
              🍿 El pico del año
            </p>
            <p className="marquee-font mt-0.5 text-3xl text-white">
              {new Date(stats.peakDay.date).toLocaleDateString("es-ES", {
                day: "numeric",
                month: "long",
              })}
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              {stats.peakDay.count} títulos marcados como vistos ese día,
              entre toda la comunidad.
            </p>
          </div>
        )}

        {stats.monthlyCounts.some((m) => m.count > 0) && (
          <div className="flex items-end gap-1 pt-1">
            {stats.monthlyCounts.map((m) => {
              const maxMonth = Math.max(
                ...stats.monthlyCounts.map((x) => x.count),
                1
              );

              return (
                <div key={m.monthIndex} className="flex flex-1 flex-col items-center gap-0.5">
                  <div
                    className="w-full rounded-t bg-amber-400/70"
                    style={{ height: `${Math.max(2, (m.count / maxMonth) * 28)}px` }}
                  />
                  <span className="text-[8px] text-zinc-500">{m.label[0]}</span>
                </div>
              );
            })}
          </div>
        )}

        {stats.longestStreak > 0 && (
          <p className="text-xs text-zinc-400">
            🔥 Racha más larga de la comunidad:{" "}
            <span className="font-bold text-amber-300">
              {stats.longestStreak}{" "}
              {stats.longestStreak === 1 ? "día" : "días"} seguidos
            </span>{" "}
            con alguna cuenta viendo algo.
          </p>
        )}
      </div>
    ),
  });

  if (stats.topGenres.length > 0) {
    const [first, ...rest] = stats.topGenres;

    slides.push({
      id: "genero",
      node: (
        <div className="flex h-full flex-col justify-center gap-3 overflow-y-auto">
          <Eyebrow>El género de la comunidad</Eyebrow>

          {first && (
            <>
              <h2
                className="marquee-font text-[40px] leading-[0.92] text-white"
                style={DISPLAY_TRACKING}
              >
                {first.name}, sin duda.
              </h2>

              <GenreMountainChart genres={stats.topGenres} />

              {/* El gráfico de arriba ya trae TODOS los géneros en su
                  propio eje X (a petición explícita: "una línea
                  horizontal abajo donde se ven los géneros"), así que
                  aquí abajo no hace falta repetirlos: un podio más
                  legible que las etiquetas giradas del eje, para quien
                  solo quiere el resumen rápido. 5 en vez de 3 (a
                  petición explícita: "pon algún género más... para
                  que no esté tan vacío"). */}
              <div className="flex flex-col gap-1.5">
                {[first, ...rest.slice(0, 4)].map((g, i) => (
                  <div
                    key={g.name}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-1.5 ${
                      i === 0
                        ? "border-amber-400/40 bg-amber-400/10"
                        : "border-white/10 bg-white/[0.1]"
                    }`}
                  >
                    <span className="marquee-font w-5 text-lg text-zinc-400">
                      {i + 1}
                    </span>
                    <span className="flex-1 text-base font-bold text-white">
                      {g.name}
                    </span>
                    <span className="marquee-font text-lg text-amber-300">
                      {g.percent}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ),
    });
  }

  if (canonTop.length > 0) {
    slides.push({
      id: "progreso",
      node: (
        <div className="flex h-full flex-col justify-center gap-3 overflow-y-auto">
          <Eyebrow>El Canon de la comunidad</Eyebrow>
          <h2
            className="marquee-font text-[36px] leading-[0.95] text-white"
            style={DISPLAY_TRACKING}
          >
            Las más vistas de El Canon.
          </h2>
          <p className="text-sm text-zinc-300">
            De los 250 títulos de El Canon, estas son las que más cuentas
            distintas han marcado como vistas este {stats.year}.
          </p>
          <div className="flex flex-col gap-1.5">
            {canonTop.slice(0, 5).map((pick, i) => (
              <div
                key={pick.tmdbId}
                className={`${CARD} flex items-center gap-3 !p-2.5 ${
                  i === 0 ? "border-purple-400/30 bg-purple-400/10" : ""
                }`}
              >
                <span className="marquee-font w-5 text-center text-base text-zinc-400">
                  {i + 1}
                </span>
                <PosterThumb url={pick.posterUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">
                    {pick.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {pick.watcherCount}{" "}
                    {pick.watcherCount === 1 ? "cuenta" : "cuentas"} distintas
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    });
  }

  if (stats.topTitlesForCast.length > 0 || stats.hiddenGem || stats.topTitle) {
    slides.push({
      id: "descubriste",
      node: (
        <CommunityCastSlide
          titles={stats.topTitlesForCast}
          topTitle={stats.topTitle}
          hiddenGem={stats.hiddenGem}
        />
      ),
    });
  }

  if (stats.achievementsTotalUnlocked > 0) {
    slides.push({
      id: "logros",
      node: (
        <div className="flex h-full flex-col justify-center gap-4 overflow-y-auto">
          <Eyebrow>Los logros de todos</Eyebrow>
          <h2
            className="marquee-font text-[44px] leading-[0.95] text-white"
            style={DISPLAY_TRACKING}
          >
            {stats.achievementsTotalUnlocked} insignias desbloqueadas.
          </h2>
          <p className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-200">
            ⭐ Entre todas las cuentas de {SITE_NAME}, esos son los niveles
            de logro conseguidos hasta ahora.
          </p>

          {stats.topAchievements.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-400">
                Las insignias más conseguidas
              </p>
              {stats.topAchievements.map((a, i) => (
                <div
                  key={a.name}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-1.5 ${
                    i === 0
                      ? "border-amber-400/40 bg-amber-400/10"
                      : "border-white/10 bg-white/[0.1]"
                  }`}
                >
                  <span className="marquee-font w-5 text-lg text-zinc-400">
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm font-bold text-white">
                    {a.name}
                  </span>
                  <span className="text-xs text-zinc-400">
                    {a.userCount} {a.userCount === 1 ? "cuenta" : "cuentas"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    });
  }

  slides.push({
    id: "cta",
    node: (
      <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
        <Eyebrow>Antes de irte</Eyebrow>
        <h2
          className="marquee-font text-[44px] leading-[0.95] text-white"
          style={DISPLAY_TRACKING}
        >
          ¿Has visto el tuyo?
        </h2>
        <p className="max-w-[28ch] text-base leading-relaxed text-zinc-300">
          Esto era lo de todos juntos. Tu Resumen Anual personal tiene tus
          propias cifras, tus géneros y tus logros.
        </p>
        <Link
          href="/mi-resumen"
          className="rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Ver mi Resumen Anual
        </Link>
      </div>
    ),
  });

  return slides;
}

/** "Dato curioso": qué parte de los títulos-base lleva a esta persona. */
function sharePercent(count: number, total: number): number | null {
  if (total <= 0) return null;

  return Math.round((count / total) * 100);
}

/**
 * "Repetiste y descubriste" de la comunidad: mismo
 * useWrappedCastHighlights que el Resumen personal, pero sobre los
 * 50 títulos más vistos por TODA la comunidad (stats.topTitlesForCast,
 * community_top_titles) en vez de los títulos de una cuenta — sigue
 * respetando el límite de /api/credits (60 peticiones/min), ya que el
 * hook ya recorta a MAX_TITLES=50 y reparte en tandas de 5. Junto al
 * actor/director más repetidos en esos títulos van "lo más trendy"
 * (= topTitle, el más visto de todos) y la joya oculta de la comunidad
 * (mejor valorada entre las poco vistas, ya calculada en stats).
 */
function CommunityCastSlide({
  titles,
  topTitle,
  hiddenGem,
}: {
  titles: { tmdbId: number; mediaType: "movie" | "tv"; title: string }[];
  topTitle?: CommunityWrappedStats["topTitle"];
  hiddenGem?: CommunityWrappedStats["hiddenGem"];
}) {
  const { highlights, loading, capped } = useWrappedCastHighlights(titles);

  const actorPercent = highlights?.actor
    ? sharePercent(highlights.actor.count, titles.length)
    : null;
  const directorPercent = highlights?.director
    ? sharePercent(highlights.director.count, titles.length)
    : null;

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <Eyebrow>Repetido y descubierto</Eyebrow>
        <p className="text-sm text-zinc-400">
          Mirando los títulos del año de toda la comunidad…
        </p>
      </div>
    );
  }

  const hasActor = Boolean(highlights?.actor);
  const hasDirector = Boolean(highlights?.director);
  const hasAnything = hasActor || hasDirector || topTitle || hiddenGem;

  return (
    <div className="flex h-full flex-col justify-center gap-2 overflow-y-auto">
      {/* "Repetiste con ellos tampoco encaja, hazlo de la comunidad":
          mismo motivo en esta pantalla en vivo que en la imagen para
          compartir (lib/wrappedShareImage.ts) — "Repetiste y
          descubriste" (2ª persona) sonaba a que era el espectador
          quien repetía, cuando es la comunidad entera. Participios en
          vez de verbos conjugados, como el resto de rótulos de esta
          pantalla ("El género de la comunidad", "Los logros de
          todos"). */}
      <Eyebrow>Repetido y descubierto</Eyebrow>

      {!hasAnything && (
        <p className="max-w-[30ch] text-base text-zinc-300">
          Este año no se repitió ningún actor, actriz o director lo bastante
          entre los títulos más vistos de la comunidad.
        </p>
      )}

      {highlights?.actor && (
        <div className={`${CARD} flex items-center gap-3 !p-2.5`}>
          <PersonAvatar
            name={highlights.actor.name}
            photoPath={highlights.actor.photoPath}
            gradient="from-red-700 to-amber-800"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
              El actor/actriz más repetido
            </p>
            <p
              className="marquee-font truncate text-xl text-white"
              style={DISPLAY_TRACKING}
            >
              {highlights.actor.name}
            </p>
            <p className="text-xs font-bold text-amber-300">
              {highlights.actor.count} de los títulos más vistos
            </p>
            {highlights.actor.titles.length > 0 && (
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                En {titlesLine(highlights.actor.titles)}
              </p>
            )}
            {actorPercent !== null && (
              <p className="mt-0.5 text-[11px] leading-snug text-amber-200">
                🍿 Apareció en el {actorPercent}% de lo más visto.
              </p>
            )}
          </div>
        </div>
      )}

      {highlights?.director && (
        <div className={`${CARD} flex items-center gap-3 !p-2.5`}>
          <PersonAvatar
            name={highlights.director.name}
            photoPath={highlights.director.photoPath}
            gradient="from-blue-700 to-blue-950"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
              El director/a más repetido
            </p>
            <p
              className="marquee-font truncate text-xl text-white"
              style={DISPLAY_TRACKING}
            >
              {highlights.director.name}
            </p>
            <p className="text-xs font-bold text-amber-300">
              {highlights.director.count} de los títulos más vistos
            </p>
            {directorPercent !== null && (
              <p className="mt-0.5 text-[11px] leading-snug text-amber-200">
                🎬 Firmó el {directorPercent}% de lo más visto.
              </p>
            )}
          </div>
        </div>
      )}

      {topTitle && (
        <div
          className={`${CARD} flex items-center gap-3 !p-2.5 border-red-500/25 bg-red-500/22`}
        >
          <PosterThumb url={topTitle.posterUrl} />
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-red-300">
              <FireIcon size={12} /> Lo más trendy de la comunidad
            </p>
            <p
              className="marquee-font truncate text-xl text-white"
              style={DISPLAY_TRACKING}
            >
              {topTitle.title}
            </p>
            <p className="truncate text-xs text-zinc-400">
              {topTitle.watcherCount}{" "}
              {topTitle.watcherCount === 1 ? "cuenta lo vio" : "cuentas lo vieron"}.
            </p>
          </div>
        </div>
      )}

      {hiddenGem && (
        <div
          className={`${CARD} flex items-center gap-3 !p-2.5 border-amber-400/25 bg-amber-400/22`}
        >
          <PosterThumb url={hiddenGem.posterUrl} />
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-300">
              <GemIcon size={12} /> La joya oculta de la comunidad
            </p>
            <p
              className="marquee-font truncate text-xl text-white"
              style={DISPLAY_TRACKING}
            >
              {hiddenGem.title}
            </p>
            <p className="text-xs leading-snug text-zinc-400">
              {"★".repeat(Math.round(hiddenGem.rating))} de media, casi nadie
              más la ha visto.
            </p>
          </div>
        </div>
      )}

      {capped && (
        <p className="text-[10px] text-zinc-500">
          Calculado sobre los títulos más vistos de la comunidad.
        </p>
      )}
    </div>
  );
}

type FinalCardState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; file: File; url: string };

function CommunityFinalShareCard({
  stats,
  canonTop,
}: {
  stats: CommunityWrappedStats;
  canonTop: CommunityCanonPick[];
}) {
  const { session } = useAuth();
  const [state, setState] = useState<FinalCardState>({ status: "loading" });
  const [message, setMessage] = useState("");
  // Mismo hook que la diapositiva "descubriste" (CommunityCastSlide):
  // su caché de módulo (creditsCache, hooks/useWrappedCastHighlights.ts)
  // hace que esta segunda llamada no repita peticiones a /api/credits
  // si esa diapositiva ya se vio — y si no, las pide ella misma (sigue
  // acotada a los 50 títulos más vistos de la comunidad).
  const { highlights: castHighlights } = useWrappedCastHighlights(
    stats.topTitlesForCast
  );

  const fileName = `wrapped-comunidad-${stats.year}-la-butaca-secreta.png`;

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    async function run() {
      try {
        const blob = await createWrappedShareImage({
          siteName: SITE_NAME,
          siteUrl: SITE_URL,
          year: stats.year,
          // El titular normal es "MI {año} EN CINE" (personal); con
          // displayName se convierte en "EL {año} DE {NOMBRE}" — se
          // reutiliza para que diga "la comunidad" en vez del nombre de
          // una cuenta.
          displayName: "la comunidad",
          totalWatched: stats.totalWatched,
          topGenreName: stats.topGenres[0]?.name,
          longestStreak: 0,
          approxHours: stats.approxHours,
          achievementsTotalUnlocked: stats.achievementsTotalUnlocked,
          topGenres: stats.topGenres,
          // "tambien quiero que se vean los generos con el grafico, no
          // solo las barras": TODOS los géneros (sin recortar a 3),
          // para el mismo gráfico de montañas de la pantalla en vivo.
          genreMountain: stats.topGenres.map((g) => ({
            name: g.name,
            count: g.count,
          })),
          // La imagen base (lib/wrappedShareImage.ts) es la del Resumen
          // personal, que no tiene por qué decir cuántas cuentas hay
          // detrás ni el reparto pelis/series: aquí sí hace falta, para
          // que la imagen no se quede corta de datos frente a las
          // tarjetas de antes (totalAccounts/extraStats son campos que
          // esa función solo usa si se los pasas).
          totalAccounts: stats.totalUsers,
          extraStats: [
            stats.peakDay
              ? {
                  label: "DÍA PICO",
                  value: new Date(stats.peakDay.date)
                    .toLocaleDateString("es-ES", { day: "numeric", month: "short" })
                    .toUpperCase()
                    .replace(".", ""),
                  color: "#fca5a5",
                }
              : null,
            stats.movieCount + stats.seriesCount > 0
              ? {
                  label: "PELIS / SERIES",
                  value: `${Math.round(
                    (stats.movieCount / (stats.movieCount + stats.seriesCount)) * 100
                  )}% / ${Math.round(
                    (stats.seriesCount / (stats.movieCount + stats.seriesCount)) * 100
                  )}%`,
                  color: "#93c5fd",
                }
              : null,
          ].filter((s): s is { label: string; value: string; color: string } =>
            Boolean(s)
          ),
          // Hasta 3 pósters (misma referencia a 3 columnas que ya usaba
          // esto con 1 solo): lo más visto, la más vista de El Canon y
          // la joya oculta — las 3 "tarjetas de póster" que pidió el
          // usuario en la imagen para compartir. "Que en la imagen no
          // salgan posters repetidos": cuando lo más visto Y la más
          // vista de El Canon son el mismo título (pasa a menudo: El
          // Canon también son títulos populares), se busca en
          // canonTop el siguiente que no se repita, en vez de mostrar
          // el mismo póster dos veces.
          spotlightPosters: (() => {
            const picks: { url: string; label: string; detail: string }[] =
              [];
            const usedTmdbIds = new Set<number>();

            if (stats.topTitle) {
              picks.push({
                url: posterSource(stats.topTitle.posterUrl) ?? "",
                label: "Lo más visto",
                detail: `${stats.topTitle.watcherCount} cuentas`,
              });
              usedTmdbIds.add(stats.topTitle.tmdbId);
            }

            const canonPick = canonTop.find(
              (c) => !usedTmdbIds.has(c.tmdbId)
            );

            if (canonPick) {
              picks.push({
                url: posterSource(canonPick.posterUrl) ?? "",
                label: "Top de El Canon",
                detail: `${canonPick.watcherCount} cuentas`,
              });
              usedTmdbIds.add(canonPick.tmdbId);
            }

            if (stats.hiddenGem && !usedTmdbIds.has(stats.hiddenGem.tmdbId)) {
              picks.push({
                url: posterSource(stats.hiddenGem.posterUrl) ?? "",
                label: "Joya oculta",
                detail: "★".repeat(Math.round(stats.hiddenGem.rating)),
              });
            }

            return picks.filter((p) => Boolean(p.url));
          })(),
          // Actor/actriz y director/a más repetidos entre los títulos
          // más vistos de la comunidad, con su foto circular — a
          // petición explícita de incluir "todas esas fotos" en la
          // imagen para compartir.
          personHighlights: [
            castHighlights?.actor
              ? {
                  name: castHighlights.actor.name,
                  label: "Actor/actriz repetido",
                  photoUrl:
                    posterSource(castHighlights.actor.photoPath ?? undefined) ??
                    undefined,
                }
              : null,
            castHighlights?.director
              ? {
                  name: castHighlights.director.name,
                  label: "Director/a repetido",
                  photoUrl:
                    posterSource(
                      castHighlights.director.photoPath ?? undefined
                    ) ?? undefined,
                }
              : null,
          ].filter((p): p is NonNullable<typeof p> => Boolean(p)),
          fontFamily: siteFont(),
        });

        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);
        setState({
          status: "ready",
          url: objectUrl,
          file: new File([blob], fileName, { type: "image/png" }),
        });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    }

    run();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // castHighlights depende de una petición aparte (useWrappedCastHighlights,
    // bajo demanda) que normalmente aún no ha terminado en el primer
    // render: sin esta dependencia la imagen se generaría sin fotos de
    // actor/director si llegan tarde. Se vuelve a generar si cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats.year, castHighlights]);

  const file = state.status === "ready" ? state.file : null;

  const canShareFiles =
    !!file &&
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  async function share() {
    if (!file) return;

    try {
      await navigator.share({
        files: [file],
        title: `${SITE_NAME} · La comunidad en ${stats.year}`,
        text: shareText(stats),
      });

      track("share_done", { method: "native", screen: "wrapped_comunidad" });
      if (session) recordShareEvent(session.user.id, "wrapped");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;

      setMessage(
        "No he podido abrir el menú de compartir. Descarga la imagen y envíala tú."
      );
    }
  }

  function download() {
    if (state.status !== "ready") return;

    const link = document.createElement("a");

    link.href = state.url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setMessage("Imagen descargada. Ya puedes enviarla o subirla.");
    track("share_done", { method: "download", screen: "wrapped_comunidad" });
    if (session) recordShareEvent(session.user.id, "wrapped");
  }

  return (
    <div className="flex h-full flex-col items-center gap-3 text-center">
      <Eyebrow>La comunidad, resumida</Eyebrow>

      <div
        className="flex w-full flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black/30"
        aria-live="polite"
      >
        {state.status === "loading" && (
          <p className="px-4 text-sm text-zinc-300">Preparando la imagen…</p>
        )}

        {state.status === "error" && (
          <p role="alert" className="px-4 text-sm text-red-300">
            No he podido crear la imagen. Inténtalo de nuevo en unos
            segundos.
          </p>
        )}

        {state.status === "ready" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={state.url}
            alt={`La comunidad en ${SITE_NAME}, ${stats.year}`}
            className="max-h-full w-auto max-w-full rounded-2xl"
          />
        )}
      </div>

      <div className="flex w-full shrink-0 gap-2">
        {canShareFiles && (
          <button
            type="button"
            onClick={share}
            className="flex-1 rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Compartir
          </button>
        )}
        <button
          type="button"
          onClick={download}
          disabled={state.status !== "ready"}
          className={`flex-1 rounded-full px-4 py-3 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50 ${
            canShareFiles
              ? "border border-white/20 hover:bg-white/10"
              : "bg-red-600 hover:bg-red-500"
          }`}
        >
          Descargar imagen
        </button>
      </div>

      {message && (
        <p role="status" className="shrink-0 text-xs text-zinc-400">
          {message}
        </p>
      )}
    </div>
  );
}

function HeaderShareButton({ stats }: { stats: CommunityWrappedStats }) {
  const { session } = useAuth();
  const [status, setStatus] = useState<"idle" | "working" | "copied">("idle");

  async function handleShare() {
    setStatus("working");

    try {
      await navigator.clipboard.writeText(shareText(stats));
      track("share_done", { screen: "wrapped_comunidad" });
      if (session) recordShareEvent(session.user.id, "wrapped");
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("idle");
    }
  }

  const label =
    status === "working"
      ? "Copiando…"
      : status === "copied"
        ? "¡Copiado!"
        : "Compartir";

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={status === "working"}
      aria-label="Compartir el Resumen de la comunidad"
      className="absolute left-4 top-9 z-20 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs font-bold text-white/80 hover:text-white disabled:opacity-60"
    >
      <ShareIcon size={13} />
      {label}
    </button>
  );
}

type State =
  | { status: "loading" }
  | { status: "empty" }
  | {
      status: "ready";
      stats: CommunityWrappedStats;
      canonTop: CommunityCanonPick[];
    };

type Props = { year: number };

export default function CommunityWrappedScreen({ year }: Props) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [index, setIndex] = useState(0);
  // "Deberia verse el wraped a pantalla completa": igual que el
  // Resumen personal (WrappedScreen.tsx, createPortal + fixed
  // inset-0), pero aquí la pantalla entera (incluso cargando/vacío)
  // va dentro del portal desde el principio, porque esta página no
  // tiene más contenido que mostrar alrededor — no es un modal que se
  // abre desde otra pantalla, es la pantalla. `mounted` evita el
  // error de createPortal en el render del servidor (document no
  // existe ahí): solo se monta en el cliente, tras el primer efecto.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Idiom estándar de "solo en el cliente" para evitar
    // createPortal/document en el render del servidor, no un derivado
    // de props/estado que debiera calcularse durante el render: no
    // hay forma de saberlo sin un efecto (el servidor no tiene DOM).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // Todo el cálculo (8 consultas agregadas sobre TODA la tabla
      // `watched` + El Canon de la comunidad) vive ahora en
      // app/api/resumen-comunidad/route.ts, cacheado 10 minutos: antes
      // esto se pedía en vivo a Supabase desde aquí mismo en CADA
      // visita de CUALQUIERA a esta página pública sin login, lo que
      // la hacía lenta de cargar. "year" sigue viniendo del backend
      // (siempre "el año en curso", igual que calcula esta misma
      // pantalla) para que la ruta pueda seguir siendo estática.
      const response = await fetch("/api/resumen-comunidad");

      const data: {
        stats: CommunityWrappedStats | null;
        canonTop: CommunityCanonPick[];
      } = response.ok
        ? await response.json()
        : { stats: null, canonTop: [] };

      if (cancelled) return;

      setState(
        data.stats
          ? { status: "ready", stats: data.stats, canonTop: data.canonTop }
          : { status: "empty" }
      );

      if (data.stats) track("summary_open", { screen: "wrapped_comunidad" });
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [year]);

  if (!mounted) return null;

  const ready = state.status === "ready";
  const slides = ready ? buildSlides(state.stats, state.canonTop) : [];
  const total = ready ? slides.length + 1 : 1; // +1: la tarjeta final con la imagen para compartir

  const currentWrapId = index < slides.length ? slides[index]?.id : "final";
  const currentWrap =
    GIFT_WRAPS[currentWrapId ?? "portada"] ?? GIFT_WRAPS.portada;

  function go(delta: 1 | -1) {
    setIndex((current) => {
      const next = current + delta;

      if (next < 0) return current;
      if (next >= total) return current;

      return next;
    });
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-0 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resumen Anual de la comunidad"
        className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden sm:h-[90dvh] sm:rounded-[2rem] sm:border sm:border-white/10"
        style={{
          background:
            "linear-gradient(180deg, #050505 0%, #09090b 40%, #050505 100%)",
        }}
      >
        {/* Antes el fondo de color (GiftWrapLayer) solo cubría la zona
            de contenido, así que la cabecera (título + "Volver") se
            veía como un bloque aparte, oscuro y plano, encima de un
            degradado de otro color — a petición explícita ("no me
            gusta esa separación, debería ser todo 1") ahora cubre el
            diálogo entero, de una sola vez, detrás de la cabecera y
            del contenido por igual. */}
        <GiftWrapLayer wrap={currentWrap} />

        {/* "La X y el compartir del wrapped no funcionan": la X y el
            botón de compartir van posicionados "absolute" dentro de
            esta cabecera, a top-9 (36px) — más abajo de lo que esta
            caja ocupa de verdad (solo tiene contenido en flujo normal
            cuando se ve la barra de progreso, unos pocos px con
            px-5 pt-5), así que de hecho "sobresalen" por debajo de su
            propia caja. El panel de contenido de debajo es un hermano
            posterior con el MISMO z-10 (su propio contexto de
            apilamiento, ya que también es "relative"): en un empate de
            z-index entre hermanos, pinta encima el que va después en
            el DOM, así que ese panel se comía los clics de los
            botones aunque se vieran "por encima" a simple vista. Con
            z-20 aquí (más que el z-10 del panel de contenido) esta
            cabecera entera, botones incluidos, queda siempre por
            encima, sin más */}
        <div className="relative z-20 shrink-0 px-5 pt-5">
          {ready && (
            <div className="flex gap-1.5">
              {Array.from({ length: total }).map((_, i) => (
                <div
                  key={i}
                  className={`h-[3px] flex-1 rounded-full ${
                    i <= index ? "bg-amber-400" : "bg-white/15"
                  }`}
                />
              ))}
            </div>
          )}

          {ready && index !== slides.length && (
            <HeaderShareButton stats={state.stats} />
          )}

          {/* "En vez de volver usaría lo de siempre (una X y un botón
              de compartir)": mismo patrón que el Resumen personal
              (WrappedScreen.tsx) — nada de "← Volver" ni título propio,
              solo la X para salir. Esta pantalla no es un modal con
              callback (se llega por /resumen-comunidad, no desde otra
              pantalla), así que "cerrar" es volver atrás en el
              historial, igual que BackLink, pero con el mismo icono y
              posición que el cierre del Resumen personal. */}
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) router.back();
              else router.push("/");
            }}
            aria-label="Cerrar Resumen Anual de la comunidad"
            className="absolute right-4 top-9 z-20 rounded-full bg-black/40 p-1.5 text-white/80 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="relative z-10 flex-1 overflow-hidden px-6 py-4">
          <div className="relative z-10 h-full">
            {state.status === "loading" && (
              <p className="flex h-full items-center justify-center text-sm text-zinc-400">
                Preparando el resumen de la comunidad…
              </p>
            )}

            {state.status === "empty" && (
              <p className="flex h-full items-center justify-center text-center text-sm text-zinc-400">
                Todavía no hay suficientes datos de la comunidad para {year}.
                Vuelve más adelante.
              </p>
            )}

            {ready &&
              (index < slides.length ? (
                slides[index].node
              ) : (
                <CommunityFinalShareCard
                  stats={state.stats}
                  canonTop={state.canonTop}
                />
              ))}
          </div>

          {ready && (
            <>
              {index > 0 && (
                <button
                  type="button"
                  aria-label="Pantalla anterior"
                  onClick={() => go(-1)}
                  className="absolute inset-y-0 left-0 z-20 flex w-1/3 items-center justify-start pl-2"
                >
                  {/* "No se ven las flechitas para pasar en los
                      laterales": la zona de toque ocupaba un tercio de
                      cada lado pero era invisible del todo, solo con
                      aria-label. Flecha a baja opacidad para que se
                      note que hay algo ahí sin competir con el
                      contenido de la diapositiva. */}
                  <ChevronIcon
                    direction="left"
                    size={22}
                    className="text-white/40 drop-shadow"
                  />
                </button>
              )}
              {index < total - 1 && (
                <button
                  type="button"
                  aria-label="Siguiente pantalla"
                  onClick={() => go(1)}
                  className="absolute inset-y-0 right-0 z-20 flex w-1/3 items-center justify-end pr-2"
                >
                  <ChevronIcon
                    direction="right"
                    size={22}
                    className="text-white/40 drop-shadow"
                  />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
