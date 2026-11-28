"use client";

import Link from "next/link";

/**
 * Cinta diagonal en la esquina de la tarjeta, anunciando el Resumen
 * Anual mientras dure la temporada (diciembre). Es solo un gancho
 * visual, no un CTA que compita con el resto de la portada — por eso
 * no se puede cerrar ni hay una segunda opción al lado.
 *
 * El contenedor exterior (este componente lo coloca un padre con
 * `relative`) solo reserva una esquina cuadrada con `overflow-hidden`:
 * es una "máscara" pensada únicamente para recortar la cinta en la
 * esquina sin tocar el resto del contenido (p. ej. el título de
 * Header), que vive fuera de esta máscara y no se ve afectado.
 */
export default function WrappedRibbon() {
  return (
    <div
      className="
        pointer-events-none
        absolute
        right-0
        top-0
        z-40
        h-[145px]
        w-[145px]
        overflow-hidden
        sm:h-[280px]
        sm:w-[280px]
        md:h-[320px]
        md:w-[320px]
      "
    >
      {/* Listón dorado pegado al borde REAL superior de la máscara
          (ver nota más abajo sobre "esquinas a 45 con los bordes"). */}
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 z-30 h-[2px] bg-gradient-to-r from-transparent via-amber-300/80 to-amber-300/40 sm:h-[3px] md:h-[3px]"
      />
      {/* Listón dorado pegado al borde REAL derecho de la máscara. */}
      <span
        aria-hidden
        className="absolute inset-y-0 right-0 z-30 w-[2px] bg-gradient-to-b from-transparent via-amber-300/80 to-amber-300/40 sm:w-[3px] md:w-[3px]"
      />
      {/*
        Números afinados a mano (ver scratchpad de la sesión), para que
        los DOS extremos de la cinta se corten limpios por un borde
        real de la máscara (arriba y a la derecha, que coinciden con
        la esquina real de la tarjeta) y ninguno quede flotando como
        una punta suelta en mitad de la nada, ni se corte por el borde
        inferior o izquierdo (que no son una esquina real).

        Comprobado con getBoundingClientRect() del propio <Link> ya
        rotado, comparado con el de la máscara: hay que verificar
        rTop < maskTop y rRight > maskRight (ambos extremos
        recortados, con margen) y rLeft > maskLeft y rBottom <
        maskBottom (ninguno de los otros dos tocando el borde). Si se
        retoca el ancho, el padding o la letra, hay que repetir esta
        comprobación — a ojo en una captura es fácil que un extremo
        quede a 1-2px del borde sin llegar a recortarse de verdad.

        "TU RESUMEN" lleva su propio -webkit-text-stroke (no
        font-bold: Bebas Neue solo tiene un peso real y el navegador
        la "engorda" sintéticamente, dejándola borrosa — ver
        app/globals.css). El stroke es la forma correcta de hacerla
        ver más gruesa sin ese efecto.

        Texto en español, sin "Wrapped" (nombre interno en inglés que
        no se usa en ningún otro sitio de la app: el resto siempre
        dice "Mi Resumen"/"Resumen Anual") — antes decía "WRAPPED
        2026" / "NO TE LO PIERDAS".

        Antes todo el texto era negro sobre el degradado naranja: con
        el stroke también negro (mismo color que el relleno) quedaba
        totalmente plano, sin ningún contraste real. Después se probó
        blanco+contorno para "TU RESUMEN" y dorado para "ANUAL 2026",
        pero seguía sin verse como un cartel de verdad.

        El primer intento (rojo/granate + relleno dorado + Dancing
        Script) se descartó por "feísimo": la fuente demasiado fina
        sin personalidad navideña, y el look general más "cartel de
        cine" que "tarjeta de Navidad". A petición explícita: tira
        roja (roja de verdad, no granate oscuro) con letra BLANCA y
        destellos dorados, fuente de caligrafía tipo handscript con
        trazo grueso (ver referencia que mandó el usuario: una script
        de pincel con mucho contraste grueso/fino, no una script fina
        y elegante).

        "Tu Resumen" en blanco con un contorno oscuro fino (para que
        no se funda con el rojo de fondo) y un resplandor dorado
        (destellos de luz); "Anual 2026" igual pero sin el resplandor,
        de subtítulo. Los destellos dorados/blancos del propio fondo
        de la cinta son un overlay aparte (el <span aria-hidden> de
        abajo) con varios radial-gradient puntuales a modo de
        purpurina/luces — no afecta al tamaño del enlace porque es
        position:absolute (fuera del flujo), así que no hace falta
        rehacer la comprobación de recorte por este motivo.

        Fuente script navideña (festive-font, Yellowtail — ver
        app/layout.tsx), no la marquesina de cine (marquee-font) del
        resto de la app. Con mayúscula inicial solo ("Tu Resumen", no
        "TU RESUMEN"): una script en VERSALITAS pierde los enlaces
        entre letras y se vuelve menos legible (ver nota en
        app/globals.css). Sin letter-spacing ampliado tampoco, por el
        mismo motivo: una script necesita que las letras se toquen.

        Siguiente ronda ("mejoor, mas volumen mas dorado mas
        personalidad y las esquinas a 45 con los bordes"):
        - Volumen: shadow en capas (un "canto" oscuro pegado al borde
          inferior de la cinta, para dar sensación de grosor/relieve,
          más un resplandor amplio por debajo para profundidad) en vez
          de una sola sombra plana.
        - Más dorado: ring más grueso y más opaco, y dos listones
          dorados finos pegados a los bordes REALES de la máscara
          (arriba y a la derecha — ver más abajo), más brillo en el
          resplandor del texto.
        - Personalidad: una franja de brillo satinado diagonal en el
          overlay de destellos, para que la cinta no se vea plana sino
          con textura de tela/cinta de verdad.
        - "Las esquinas a 45 con los bordes": dos listones dorados
          (los <span aria-hidden> con top-0/right-0 de abajo) pegados
          exactamente a los dos bordes REALES de la máscara, para que
          el filo dorado de la cinta (que va a 45°) parezca continuar
          por el borde recto de la propia tarjeta, como un marco en
          inglete — en vez de cortarse de golpe donde la máscara
          recorta la cinta. Son position:absolute dentro de la propia
          máscara (no dentro del <Link>), así que no tocan el tamaño
          ni la posición de la cinta y no hace falta repetir la
          comprobación de recorte.
      */}
      <Link
        href="/mi-resumen"
        aria-label="Ver tu Resumen Anual 2026"
        className="
          festive-font
          pointer-events-auto
          absolute
          right-[-44px]
          top-[16px]
          flex
          w-[185px]
          rotate-45
          flex-col
          items-center
          gap-[1px]
          whitespace-nowrap
          bg-gradient-to-br from-red-600 via-red-700 to-red-900
          py-[5px]
          text-center
          leading-none
          shadow-[0_2px_0_rgba(69,10,10,0.9),0_1px_0_rgba(255,255,255,0.2)_inset,0_8px_20px_rgba(0,0,0,0.65)]
          ring-[2.5px]
          ring-inset
          ring-amber-300/90
          transition-transform
          hover:scale-105
          focus-visible:outline-2
          focus-visible:outline-offset-2
          focus-visible:outline-white
          sm:right-[-36px]
          sm:top-[60px]
          sm:w-[280px]
          sm:gap-1.5
          sm:py-[18px]
          md:right-[-40px]
          md:top-[70px]
          md:w-[320px]
          md:gap-2
          md:py-[22px]
        "
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: [
              "linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.22) 47%, rgba(255,235,180,0.16) 51%, transparent 60%)",
              "radial-gradient(circle at 18% 18%, rgba(255,255,255,0.95) 0%, transparent 1.6%)",
              "radial-gradient(circle at 48% 10%, rgba(255,222,140,0.9) 0%, transparent 1.3%)",
              "radial-gradient(circle at 78% 28%, rgba(255,255,255,0.85) 0%, transparent 1.4%)",
              "radial-gradient(circle at 32% 48%, rgba(255,222,140,0.85) 0%, transparent 1.2%)",
              "radial-gradient(circle at 85% 62%, rgba(255,255,255,0.8) 0%, transparent 1.3%)",
              "radial-gradient(circle at 15% 78%, rgba(255,222,140,0.8) 0%, transparent 1.2%)",
              "radial-gradient(circle at 60% 85%, rgba(255,255,255,0.75) 0%, transparent 1.3%)",
            ].join(", "),
          }}
        />
        <span
          className="relative z-10 text-[22px] text-white sm:text-[36px] md:text-[42px]"
          style={{
            WebkitTextStroke: "0.5px #7f1d1d",
            textShadow:
              "0 1px 2px rgba(0,0,0,0.5), 0 0 8px rgba(255,215,130,0.85), 0 0 16px rgba(255,200,90,0.6), 0 0 26px rgba(255,235,180,0.45)",
          }}
        >
          Tu Resumen
        </span>
        <span
          className="relative z-10 text-[13px] text-amber-50 sm:text-[21px] md:text-[24px]"
          style={{
            WebkitTextStroke: "0.35px #7f1d1d",
            textShadow:
              "0 1px 3px rgba(0,0,0,0.5), 0 0 10px rgba(255,210,120,0.4)",
          }}
        >
          Anual 2026
        </span>
      </Link>
    </div>
  );
}
