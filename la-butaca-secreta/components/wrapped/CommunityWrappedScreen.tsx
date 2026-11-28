"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import { track } from "@/lib/analytics";
import { posterSource } from "@/lib/share";
import { recordShareEvent } from "@/lib/supabase/achievements";
import {
  fetchCommunityWrappedStats,
  type CommunityWrappedStats,
} from "@/lib/supabase/communityWrapped";
import { createWrappedShareImage } from "@/lib/wrappedShareImage";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { ShareIcon } from "@/components/icons/Icons";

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
 * marquesina enorme, tarjeta final con imagen para compartir) pero
 * reescrito en un archivo propio y más corto: solo 4 categorías con
 * datos que de verdad existen agregados hoy (supabase/migrations/
 * 202611281930_wrapped_comunidad.sql) — nada de racha ni de El Canon,
 * que son conceptos por cuenta y no tienen un equivalente agregado con
 * sentido.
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
  logros: { glowA: "rgba(234,88,12,0.3)", glowB: "rgba(21,128,61,0.14)" },
  cta: { glowA: "rgba(15,118,110,0.3)", glowB: "rgba(251,191,36,0.14)" },
  final: { glowA: "rgba(220,38,38,0.3)", glowB: "rgba(251,191,36,0.18)" },
};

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

function buildSlides(stats: CommunityWrappedStats): Slide[] {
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
      </div>
    ),
  });

  if (stats.topGenres.length > 0 || stats.topTitle) {
    const [first, ...rest] = stats.topGenres;

    slides.push({
      id: "genero",
      node: (
        <div className="flex h-full flex-col justify-center gap-3">
          <Eyebrow>El género y lo más visto</Eyebrow>

          {first && (
            <>
              <h2
                className="marquee-font text-[48px] leading-[0.92] text-white"
                style={DISPLAY_TRACKING}
              >
                {first.name}, sin duda.
              </h2>
              <div className="flex flex-col gap-1.5">
                {[first, ...rest.slice(0, 2)].map((g, i) => (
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

          {stats.topTitle && (
            <div
              className={`${CARD} flex items-center gap-3 !p-3 border-red-500/25 bg-red-500/22`}
            >
              {posterSource(stats.topTitle.posterUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={posterSource(stats.topTitle.posterUrl)}
                  alt=""
                  className="h-20 w-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="h-20 w-14 shrink-0 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900" />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-red-300">
                  Lo más visto de la comunidad
                </p>
                <p
                  className="marquee-font truncate text-2xl text-white"
                  style={DISPLAY_TRACKING}
                >
                  {stats.topTitle.title}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {stats.topTitle.watcherCount}{" "}
                  {stats.topTitle.watcherCount === 1
                    ? "cuenta lo vio"
                    : "cuentas distintas lo vieron"}{" "}
                  este año.
                </p>
              </div>
            </div>
          )}
        </div>
      ),
    });
  }

  if (stats.achievementsTotalUnlocked > 0) {
    slides.push({
      id: "logros",
      node: (
        <div className="flex h-full flex-col justify-center gap-4">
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

type FinalCardState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; file: File; url: string };

function CommunityFinalShareCard({ stats }: { stats: CommunityWrappedStats }) {
  const { session } = useAuth();
  const [state, setState] = useState<FinalCardState>({ status: "loading" });
  const [message, setMessage] = useState("");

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
          spotlightPosters: stats.topTitle
            ? [
                {
                  url: posterSource(stats.topTitle.posterUrl) ?? "",
                  label: "Lo más visto por la comunidad",
                  detail: `${stats.topTitle.watcherCount} cuentas`,
                },
              ].filter((p) => Boolean(p.url))
            : [],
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats.year]);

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
      className="absolute left-0 top-0 z-20 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs font-bold text-white/80 hover:text-white disabled:opacity-60"
    >
      <ShareIcon size={13} />
      {label}
    </button>
  );
}

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ready"; stats: CommunityWrappedStats };

type Props = { year: number };

export default function CommunityWrappedScreen({ year }: Props) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const stats = await fetchCommunityWrappedStats(year);

      if (cancelled) return;

      setState(stats ? { status: "ready", stats } : { status: "empty" });

      if (stats) track("summary_open", { screen: "wrapped_comunidad" });
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [year]);

  if (state.status === "loading") {
    return (
      <p className="py-10 text-center text-sm text-zinc-300">
        Preparando el resumen de la comunidad…
      </p>
    );
  }

  if (state.status === "empty") {
    return (
      <p className="py-10 text-center text-sm text-zinc-300">
        Todavía no hay suficientes datos de la comunidad para {year}.
        Vuelve más adelante.
      </p>
    );
  }

  const { stats } = state;
  const slides = buildSlides(stats);
  const total = slides.length + 1; // +1: la tarjeta final con la imagen para compartir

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

  return (
    <div
      className="relative flex h-[75vh] max-h-[640px] min-h-[420px] w-full flex-col overflow-hidden rounded-[2rem] border border-white/10"
      style={{
        background:
          "radial-gradient(circle at top left, rgba(220,38,38,0.18), transparent 30%), radial-gradient(circle at top right, rgba(59,130,246,0.12), transparent 30%), linear-gradient(180deg, #050505 0%, #09090b 40%, #050505 100%)",
      }}
    >
      <div className="relative shrink-0 px-5 pt-5">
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

        {index !== slides.length && (
          <div className="relative mt-3 h-6">
            <HeaderShareButton stats={stats} />
          </div>
        )}
      </div>

      <div className="relative flex-1 overflow-hidden px-6 py-4">
        <GiftWrapLayer wrap={currentWrap} />

        <div className="relative z-10 h-full">
          {index < slides.length ? (
            slides[index].node
          ) : (
            <CommunityFinalShareCard stats={stats} />
          )}
        </div>

        {index > 0 && (
          <button
            type="button"
            aria-label="Pantalla anterior"
            onClick={() => go(-1)}
            className="absolute inset-y-0 left-0 z-20 w-1/3"
          />
        )}
        {index < total - 1 && (
          <button
            type="button"
            aria-label="Siguiente pantalla"
            onClick={() => go(1)}
            className="absolute inset-y-0 right-0 z-20 w-1/3"
          />
        )}
      </div>
    </div>
  );
}
