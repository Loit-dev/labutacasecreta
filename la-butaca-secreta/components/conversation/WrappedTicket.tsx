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
 * Siguiente ronda ("la has inclinado en la dirección contraria y aún
 * lo reduciría otro 1/3"): rotate-6 en vez de -rotate-6 (gira al
 * lado contrario), y ancho ~2/3 del anterior (de 210/250px a
 * 140/165px). El sello pasa a ir debajo del titular (ya no hay sitio
 * a su lado) en vez de en la misma fila.
 *
 * Las rondas de "agranda el logo/'Edición limitada'" subieron el
 * ancho base (no solo sm:) a 162px para que cupiera todo, pero en un
 * móvil real de verdad (más estrecho que el viewport de prueba de
 * 390px, o con metrics de fuente algo distintas) eso se veía
 * demasiado grande: tapaba buena parte de "Tu sesión" en vez de ser
 * un detalle en la esquina. Se separan los tamaños por breakpoint:
 * en móvil (sin prefijo) todo vuelve a ser más pequeño (120px de
 * ancho, icono y letras más chicos); a partir de sm: se mantienen los
 * tamaños ya afinados (190px), donde sí había sitio de sobra.
 *
 * El número de serie y "Edición limitada" se quitaron en esa ronda
 * por no caber bien, pero se pidió explícitamente no quitarlos: están
 * de vuelta, en letra muy pequeña (son detalle decorativo, no
 * información que haya que poder leer sin esfuerzo). Número de serie
 * "Nº 48283" en vez de "Nº 002026" (el año en el número quedaba raro,
 * a petición explícita se cambia por un número sin relación visible
 * con el año).
 *
 * Usa el logo real de la app (icono + "LA BUTACA SECRETA", mismo
 * icono que TopBar.tsx) en tinta oscura (fondo claro aquí, no la
 * portada oscura). Sin "Wrapped" en el texto (nombre interno en
 * inglés que no se usa en ningún otro sitio de la app: ver nota en
 * WrappedRibbon.tsx) — el titular dice "Resumen Anual 2026".
 *
 * Rondas posteriores: se quitó "La Butaca Secreta" del logo (solo
 * icono, bien centrado); se quitó "2026" del titular (queda "Resumen
 * Anual"), se bajó una línea (mt-2.5/mt-3.5) y se agrandó junto con el
 * número de serie. Inclinación: rotate-12 → a petición explícita
 * ("inclínalo 3 veces más de lo que lo has hecho") se multiplica por
 * 3 el ángulo ya alcanzado: rotate-[36deg].
 *
 * El agrandado del titular (10/13px → 13/17px) hizo que "Resumen
 * Anual" se partiera en dos líneas en el ancho fijo de la tarjeta: no
 * se quería ese cambio de tamaño ni el salto de línea, así que el
 * titular vuelve a su tamaño original (10px/13px) y lleva
 * whitespace-nowrap para garantizar una sola fila cueste lo que
 * cueste (ya no depende de que quepa "de milagro").
 *
 * El sello "VER AHORA" quedaba demasiado pegado a la esquina
 * inferior-derecha, donde la máscara de esquina mordida (cornerMaskImage,
 * más abajo) le recortaba parte del círculo: más padding en la columna
 * del titular/sello lo aleja de esa esquina.
 *
 * Destino del enlace: ya no manda al Resumen Anual personal
 * (/mi-resumen) sino al Resumen de la comunidad (/resumen-comunidad,
 * components/wrapped/CommunityWrappedScreen.tsx) — datos agregados de
 * TODAS las cuentas juntas, no solo de quien hace clic. Ese resumen
 * global termina con un botón "¿Has visto el tuyo?" que sí lleva a
 * /mi-resumen, así que el personal sigue siendo alcanzable desde aquí,
 * solo que en un paso más.
 *
 * "Desplaza mas hacia la derecha la entrada al wrapped en la
 * portada": right-2/sm:right-6 → right-0/sm:right-2, más pegada al
 * borde derecho de la tarjeta.
 */
export default function WrappedTicket() {
  // Cuatro cuartos de círculo recortados en las esquinas (mordida de
  // entrada perforada). `intersect` hace que el área final solo sea
  // opaca donde TODAS las capas son opacas: así cada capa solo "come"
  // su propia esquina, sin que las otras tres rellenen el hueco (con
  // el modo por defecto, "add", el hueco se taparía otra vez).
  const cornerMaskImage = [
    "radial-gradient(circle 5px at 0 0, transparent 5px, black 5.5px)",
    "radial-gradient(circle 5px at 100% 0, transparent 5px, black 5.5px)",
    "radial-gradient(circle 5px at 0 100%, transparent 5px, black 5.5px)",
    "radial-gradient(circle 5px at 100% 100%, transparent 5px, black 5.5px)",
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
      href="/resumen-comunidad"
      aria-label="Ver el Resumen Anual de toda la comunidad"
      className="
        group
        absolute
        right-0
        top-2
        z-40
        flex
        w-[120px]
        rotate-[36deg]
        items-center
        gap-0.5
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
        sm:right-2
        sm:top-4
        sm:w-[190px]
        sm:gap-1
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
        className="absolute right-0.5 top-0.5 font-mono text-[6px] tracking-wider text-red-900/45 sm:right-1 sm:text-[8px]"
      >
        Nº 48283
      </span>

      {/* Logo (solo el icono, sin "LA BUTACA SECRETA": a petición
          explícita, para que quede más limpio a este tamaño tan
          pequeño), separado del resto por una línea de "ojales"
          (puntos), como el troquelado de una entrada. Centrado en su
          columna (justify-center) en vez de arriba del todo, ahora
          que no hay texto debajo que lo empuje visualmente. */}
      <div
        className="
          flex
          shrink-0
          items-center
          justify-center
          border-r
          border-dotted
          border-red-900/30
          py-1
          pl-1
          pr-1.5
          sm:py-1.5
          sm:pl-1.5
          sm:pr-2
        "
      >
        <img
          src="/butaca-icon.png"
          alt=""
          aria-hidden="true"
          className="h-6 w-auto shrink-0 sm:h-9"
        />
      </div>

      {/* Titular + sello */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 py-1.5 pr-2.5 sm:gap-1 sm:py-2.5 sm:pr-3.5">
        <span
          className="marquee-font mt-2.5 whitespace-nowrap text-[10px] leading-tight text-[#5c1a1a] sm:mt-3.5 sm:text-[13px]"
          style={{ textShadow: "0 1px 0 rgba(255,255,255,0.35)" }}
        >
          Resumen Anual
        </span>

        <div className="flex w-full items-center justify-between gap-1">
          <span className="whitespace-nowrap text-[6px] uppercase leading-tight tracking-[0.08em] text-amber-900/60 sm:text-[7px]">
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
              border
              border-double
              border-red-800/70
              px-0.5
              py-0.5
              text-[4px]
              leading-none
              text-red-800/80
              transition-transform
              group-hover:rotate-0
              sm:px-1
              sm:text-[5px]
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
