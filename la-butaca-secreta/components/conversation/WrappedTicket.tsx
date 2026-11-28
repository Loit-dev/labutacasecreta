"use client";

import Link from "next/link";

/**
 * Tarjeta-entrada de cine anunciando el Resumen Anual mientras dure
 * la temporada (diciembre). Sustituye a la cinta diagonal de esquina
 * (WrappedRibbon.tsx, retirada por no convencer tras varias rondas de
 * rediseño) por un formato distinto: una "entrada" de cartulina clara
 * con borde discontinuo rojo, como una pegatina/ticket navideño — a
 * petición explícita, a partir de una referencia visual que mandó el
 * usuario (tarjetas tipo "2026 Wrapped" con fondo crema, borde
 * punteado, gorro de Papá Noel, estrellas doradas y botón rojo de
 * CTA).
 *
 * Usa el logo real de la app (icono + "LA BUTACA SECRETA", mismo
 * icono que TopBar.tsx) en vez del clapperboard/logo genérico de la
 * referencia — en colores oscuros (en vez de blanco) porque aquí el
 * fondo es claro, no la portada oscura.
 *
 * Sin "Wrapped" en el texto (nombre interno en inglés que no se usa
 * en ningún otro sitio de la app: ver nota en WrappedRibbon.tsx) — el
 * titular dice "Tu Resumen Anual 2026", como en el resto de la app.
 *
 * Gira un poco (-rotate-1) y endereza al pasar el ratón (hover), como
 * una pegatina pegada de verdad, igual que en la referencia.
 */
export default function WrappedTicket() {
  return (
    <Link
      href="/mi-resumen"
      aria-label="Ver tu Resumen Anual 2026"
      className="
        group
        relative
        mb-5
        flex
        -rotate-1
        flex-col
        gap-3
        overflow-hidden
        rounded-2xl
        border-[3px]
        border-dashed
        border-red-700/60
        bg-gradient-to-br
        from-amber-50
        via-orange-50
        to-amber-100
        px-4
        py-4
        text-left
        shadow-[0_10px_26px_rgba(0,0,0,0.45)]
        transition-transform
        hover:rotate-0
        hover:scale-[1.01]
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-white
        sm:flex-row
        sm:items-center
        sm:gap-5
        sm:px-6
        sm:py-5
      "
    >
      {/* Logo + nombre: mismo icono que TopBar.tsx, en colores
          oscuros (fondo claro aquí, no la portada oscura). Separado
          del resto por un borde punteado, como el troquelado de una
          entrada de cine de verdad. */}
      <div
        className="
          flex
          shrink-0
          items-center
          gap-2
          border-b-[3px]
          border-dashed
          border-red-700/35
          pb-3
          sm:flex-col
          sm:items-start
          sm:gap-1
          sm:border-b-0
          sm:border-r-[3px]
          sm:pb-0
          sm:pr-5
        "
      >
        <img
          src="/butaca-icon.png"
          alt=""
          aria-hidden="true"
          className="h-9 w-auto shrink-0 sm:h-10"
        />
        <span className="marquee-font text-sm leading-tight text-red-950 sm:text-base">
          LA BUTACA{" "}
          <span className="bg-gradient-to-r from-amber-500 via-red-600 to-red-800 bg-clip-text text-transparent">
            SECRETA
          </span>
        </span>
      </div>

      {/* Titular + CTA */}
      <div className="flex flex-1 flex-col items-start gap-1">
        <span
          aria-hidden="true"
          className="tracking-[0.3em] text-amber-600 text-xs sm:text-sm"
        >
          ✦ ✦ ✦
        </span>

        <span
          className="marquee-font text-xl leading-none text-red-700 sm:text-2xl md:text-3xl"
          style={{ WebkitTextStroke: "0.5px #fde68a" }}
        >
          Tu Resumen Anual 2026
        </span>

        <span className="text-sm text-amber-900/80 sm:text-base">
          🎄 Tu año en el cine, de un vistazo
        </span>

        <span
          className="
            marquee-font
            mt-2
            inline-flex
            shrink-0
            items-center
            gap-1.5
            self-start
            rounded-full
            bg-gradient-to-br
            from-red-600
            to-red-800
            px-4
            py-2
            text-xs
            text-white
            shadow-[0_3px_10px_rgba(127,29,29,0.5)]
            transition-transform
            group-hover:scale-105
            sm:text-sm
          "
        >
          Descúbrelo ahora →
        </span>
      </div>
    </Link>
  );
}
