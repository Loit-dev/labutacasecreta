"use client";

import Link from "next/link";

/**
 * Tarjeta-entrada de cine anunciando el Resumen Anual mientras dure
 * la temporada (diciembre). Sustituye a la cinta diagonal de esquina
 * (WrappedRibbon.tsx, retirada por no convencer tras varias rondas de
 * rediseño).
 *
 * Primera versión de esta tarjeta: fondo crema brillante, borde
 * discontinuo rojo grueso, muy grande — se pidió "más pequeño, y que
 * parezca una entrada de cine antigua". Ahora:
 * - Más pequeña (iconos, tipografía y relleno reducidos).
 * - Papel "envejecido" (kraft/sepia con manchas sutiles tipo
 *   foxing, en vez de crema brillante uniforme) y tinta oscura en vez
 *   de rojo saturado para el titular (como una entrada impresa,
 *   descolorida por el tiempo, no un cartel nuevo).
 * - Borde fino doble (como el filo de una entrada real) en vez del
 *   borde discontinuo grueso.
 * - "Ojales" (puntos) en la línea de separación en vez de un simple
 *   guión discontinuo, como los agujeritos de una entrada perforada.
 * - Número de serie y texto pequeño de "validez", típicos de una
 *   entrada de verdad.
 * - El CTA ahora es un sello de tinta (óvalo rojo girado, con doble
 *   anillo), no un botón moderno — como el sello que se estampa en
 *   una entrada al usarla.
 *
 * Usa el logo real de la app (icono + "LA BUTACA SECRETA", mismo
 * icono que TopBar.tsx) en tinta oscura (fondo claro aquí, no la
 * portada oscura). Sin "Wrapped" en el texto (nombre interno en
 * inglés que no se usa en ningún otro sitio de la app: ver nota en
 * WrappedRibbon.tsx) — el titular dice "Tu Resumen Anual 2026".
 */
export default function WrappedTicket() {
  return (
    <Link
      href="/mi-resumen"
      aria-label="Ver tu Resumen Anual 2026"
      className="
        group
        relative
        mb-4
        flex
        -rotate-1
        flex-col
        gap-2
        overflow-hidden
        rounded-md
        border
        border-red-900/40
        text-left
        shadow-[0_6px_16px_rgba(0,0,0,0.4)]
        ring-1
        ring-inset
        ring-amber-900/15
        transition-transform
        hover:rotate-0
        hover:scale-[1.01]
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-white
        sm:flex-row
        sm:items-center
        sm:gap-4
      "
      style={{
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
        className="absolute right-2 top-1.5 font-mono text-[9px] tracking-wider text-red-900/45"
      >
        Nº 002026
      </span>

      {/* Logo + nombre, separados del resto por una línea de
          "ojales" (puntos), como el troquelado de una entrada. */}
      <div
        className="
          flex
          shrink-0
          items-center
          gap-1.5
          border-b
          border-dotted
          border-red-900/30
          px-3
          pb-2
          pt-3
          sm:flex-col
          sm:items-start
          sm:gap-0.5
          sm:border-b-0
          sm:border-r
          sm:py-3
          sm:pr-4
        "
      >
        <img
          src="/butaca-icon.png"
          alt=""
          aria-hidden="true"
          className="h-6 w-auto shrink-0 sm:h-7"
        />
        <span className="marquee-font text-[11px] leading-tight text-red-950/90 sm:text-xs">
          LA BUTACA{" "}
          <span className="text-red-800/80">SECRETA</span>
        </span>
      </div>

      {/* Titular + validez + sello */}
      <div className="flex flex-1 items-center justify-between gap-3 px-3 pb-3 pt-1 sm:py-3 sm:pr-4">
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <span
            className="marquee-font truncate text-base leading-none text-[#5c1a1a] sm:text-lg md:text-xl"
            style={{ textShadow: "0 1px 0 rgba(255,255,255,0.35)" }}
          >
            Tu Resumen Anual 2026
          </span>
          <span className="text-[11px] uppercase tracking-[0.12em] text-amber-900/60 sm:text-xs">
            Válida toda la temporada · asiento libre
          </span>
        </div>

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
            border-[2.5px]
            border-double
            border-red-800/70
            px-2.5
            py-1.5
            text-[9px]
            leading-none
            text-red-800/80
            transition-transform
            group-hover:rotate-0
            sm:px-3
            sm:py-2
            sm:text-[10px]
          "
        >
          VER
          <br />
          AHORA
        </span>
      </div>
    </Link>
  );
}
