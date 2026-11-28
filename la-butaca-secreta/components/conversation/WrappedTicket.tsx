"use client";

import Link from "next/link";
import type { CSSProperties } from "react";

/**
 * Tarjeta-entrada de cine anunciando el Resumen Anual mientras dure
 * la temporada (diciembre). Sustituye a la cinta diagonal de esquina
 * (WrappedRibbon.tsx, retirada por no convencer tras varias rondas de
 * rediseño).
 *
 * Historial de esta tarjeta (misma petición original, varias rondas
 * de ajuste): fondo crema → papel envejecido con tinta oscura y sello
 * de tinta en vez de botón moderno ("que parezca una entrada de cine
 * antigua") → 1/3 de ancho en vez de ocupar toda la fila → ahora,
 * última ronda: "las esquinas como entrada antigua, ponlo en la
 * esquina superpuesto e inclinado":
 * - Esquinas "mordidas": las cuatro esquinas tienen un cuarto de
 *   círculo recortado de verdad (no un color de relleno a juego, que
 *   no funcionaría aquí: la tarjeta está superpuesta sobre contenido
 *   variable, no sobre un fondo plano) usando un `mask-image` con
 *   cuatro radial-gradient en modo `intersect`, como el troquelado
 *   perforado de una entrada de verdad. Si el navegador no soporta
 *   `mask-composite: intersect` (Safari antiguo), se degrada sin más
 *   a esquinas rectas: no rompe nada, solo pierde el detalle.
 * - Posición: ya no ocupa su propio sitio en el flujo (no empuja al
 *   titular de Header hacia abajo); ahora es absoluta, en la esquina
 *   superior derecha de la tarjeta de la portada (el padre con
 *   `relative` que la coloca, en Conversation.tsx), inclinada y
 *   superpuesta al título como una pegatina pegada encima, no un
 *   elemento más de la página.
 * - Ancho fijo pequeño en vez de 1/3 relativo (ya no tiene sentido
 *   repartir el ancho de la fila si está superpuesta).
 *
 * Usa el logo real de la app (icono + "LA BUTACA SECRETA", mismo
 * icono que TopBar.tsx) en tinta oscura (fondo claro aquí, no la
 * portada oscura). Sin "Wrapped" en el texto (nombre interno en
 * inglés que no se usa en ningún otro sitio de la app: ver nota en
 * WrappedRibbon.tsx) — el titular dice "Resumen Anual 2026".
 */
export default function WrappedTicket() {
  // Cuatro cuartos de círculo recortados en las esquinas (mordida de
  // entrada perforada). `intersect` hace que el área final solo sea
  // opaca donde TODAS las capas son opacas: así cada capa solo "come"
  // su propia esquina, sin que las otras tres rellenen el hueco (con
  // el modo por defecto, "add", el hueco se taparía otra vez).
  const cornerMaskImage = [
    "radial-gradient(circle 7px at 0 0, transparent 7px, black 7.5px)",
    "radial-gradient(circle 7px at 100% 0, transparent 7px, black 7.5px)",
    "radial-gradient(circle 7px at 0 100%, transparent 7px, black 7.5px)",
    "radial-gradient(circle 7px at 100% 100%, transparent 7px, black 7.5px)",
  ].join(", ");

  const notchedCorners: CSSProperties = {
    WebkitMaskImage: cornerMaskImage,
    maskImage: cornerMaskImage,
    // "intersect" (sintaxis estándar moderna) hace que el resultado
    // final solo sea opaco donde TODAS las capas lo son: así cada
    // radial-gradient solo "come" su propia esquina, sin que las
    // otras tres rellenen el hueco (con el modo por defecto, "add",
    // el hueco se taparía otra vez). Sin equivalente directo en la
    // sintaxis -webkit- antigua: en un Safari viejo que la necesite,
    // esto se degrada a esquinas rectas (sin recorte), no se rompe.
    maskComposite: "intersect",
  };

  return (
    <Link
      href="/mi-resumen"
      aria-label="Ver tu Resumen Anual 2026"
      className="
        group
        absolute
        right-3
        top-2
        z-40
        flex
        w-[210px]
        -rotate-6
        items-center
        gap-2
        border
        border-red-900/40
        text-left
        shadow-[0_8px_18px_rgba(0,0,0,0.5)]
        ring-1
        ring-inset
        ring-amber-900/15
        transition-transform
        hover:rotate-0
        hover:scale-[1.03]
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-white
        sm:right-6
        sm:top-4
        sm:w-[250px]
      "
      style={{
        ...notchedCorners,
        background: [
          "radial-gradient(circle at 8% 15%, rgba(120,72,24,0.1) 0%, transparent 6%)",
          "radial-gradient(circle at 85% 80%, rgba(120,72,24,0.12) 0%, transparent 8%)",
          "radial-gradient(circle at 60% 10%, rgba(120,72,24,0.08) 0%, transparent 10%)",
          "radial-gradient(circle at 25% 90%, rgba(120,72,24,0.1) 0%, transparent 7%)",
          "linear-gradient(135deg, #f1e3bf 0%, #e8d6a8 55%, #ddc591 100%)",
        ].join(", "),
      }}
    >
      {/* Número de serie, esquina superior derecha, como el
          numerito impreso de una entrada real. */}
      <span
        aria-hidden="true"
        className="absolute right-2 top-1 font-mono text-[8px] tracking-wider text-red-900/45"
      >
        Nº 002026
      </span>

      {/* Logo, separado del resto por una línea de "ojales" (puntos),
          como el troquelado de una entrada. */}
      <div
        className="
          flex
          shrink-0
          flex-col
          items-start
          gap-0.5
          border-r
          border-dotted
          border-red-900/30
          py-2.5
          pl-2.5
          pr-2.5
        "
      >
        <img
          src="/butaca-icon.png"
          alt=""
          aria-hidden="true"
          className="h-6 w-auto shrink-0"
        />
        <span className="marquee-font text-[9px] leading-tight text-red-950/90">
          LA BUTACA{" "}
          <span className="text-red-800/80">SECRETA</span>
        </span>
      </div>

      {/* Titular + validez + sello */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-2.5 pr-3">
        <span
          className="marquee-font text-[12px] leading-tight text-[#5c1a1a]"
          style={{ textShadow: "0 1px 0 rgba(255,255,255,0.35)" }}
        >
          Resumen Anual 2026
        </span>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] uppercase tracking-[0.1em] text-amber-900/60">
            Edición limitada
          </span>

          {/* Sello de tinta, como el que se estampa en una entrada. */}
          <span
            aria-hidden="true"
            className="
              marquee-font
              flex
              shrink-0
              rotate-[-8deg]
              items-center
              justify-center
              rounded-full
              border-2
              border-double
              border-red-800/70
              px-1.5
              py-0.5
              text-[7px]
              leading-none
              text-red-800/80
              transition-transform
              group-hover:rotate-0
            "
          >
            VER
            <br />
            AHORA
          </span>
        </div>
      </div>
    </Link>
  );
}
