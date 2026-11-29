"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AccountIcon } from "@/components/conversation/TabIcons";
import { useAuth } from "@/hooks/useAuth";
import { loginHref } from "@/lib/returnTo";
import {
  countBadge,
  fetchBadgeCount,
  fetchNotifications,
  lastSeenAt,
} from "@/lib/supabase/notifications";

/**
 * "La nieve algo mas organica no tan recta por arriba y solo en la
 * zonas solidas no quiero nieve en el aire" (y, luego, "en las letras
 * no": la nieve del titular se quitó, solo queda sobre el sillón). La
 * nieve tiene que seguir de verdad el contorno de lo que tiene debajo
 * (ver ARMCHAIR_TOP_CONTOUR más abajo), no ser una franja recta que
 * flote por encima de huecos — en el sillón, los reposabrazos
 * empiezan mucho más abajo que el respaldo central.
 *
 * "No lo inviertas, junta las dos versiones en una, la del borde de
 * arriba y la de abajo": ni solo hacia dentro de la letra (se leía
 * integrada, sin volumen) ni solo abultando hacia fuera (se
 * despegaba del contorno por abajo) — las dos cosas a la vez. El
 * borde de ABAJO sigue metiéndose un poco en la letra o el sillón
 * (`contour` + `thickness`, como al principio), y el de ARRIBA
 * sobresale por encima del contorno (`contour` - `bulge`), así que la
 * cinta entera queda más gruesa y envuelve el borde real por los dos
 * lados en vez de tocarlo solo por uno. Cada curva varía con dos
 * senos de distinta frecuencia (deterministas, no Math.random(), para
 * que servidor y cliente dibujen lo mismo) para que no sea un bloque
 * recto y uniforme.
 *
 * "Encima del sillon no se ve sobresalir" / "has estropeado las
 * letras": subir la base y bajar la frecuencia del bulto arregló el
 * respaldo (ancho, con el mismo bulto repitiéndose muchas veces se
 * leía como un borde rizado) pero, aplicado igual a las letras
 * (mucho más estrechas), las dejó con un bulto desproporcionado y sin
 * la forma fina de antes. `scale` deja ajustar esto por separado:
 * 1 (por defecto, en las letras) es el tamaño ya aprobado; el sillón
 * pasa un valor mayor para un bulto más alto y de onda más larga sin
 * tocar las letras.
 */
function ribbonSnowPath(contour: Array<[number, number]>, scale = 1) {
  const bulge = (x: number) =>
    Math.max(1.5 * scale, (4 + 2.6 * Math.sin(x / (9 * scale)) + 1.4 * Math.sin(x / (3.3 * scale) + 1)) * scale);
  const thickness = (x: number) =>
    Math.max(1 * scale, (3.2 + 2 * Math.sin(x / (9 * scale) + 0.6) + 1 * Math.sin(x / (3.3 * scale) + 1.6)) * scale);

  const topLine = contour
    .map(([x, y]) => `${x.toFixed(1)},${(y - bulge(x)).toFixed(1)}`)
    .join(" L");

  const bottomLine = [...contour]
    .reverse()
    .map(([x, y]) => `${x.toFixed(1)},${(y + thickness(x)).toFixed(1)}`)
    .join(" L");

  return `M${topLine} L${bottomLine} Z`;
}

// Contorno real del sillón del icono (public/butaca-icon.png, 422×313),
// muestreado cada ~2.4px y escalado al viewBox del logo (135×100 para
// el icono dentro de "0 0 955 100"): sube mucho en el respaldo central
// y baja en los dos reposabrazos laterales, así que la nieve sigue esa
// misma silueta en vez de ir recta de lado a lado.
const ARMCHAIR_TOP_CONTOUR: Array<[number, number]> = [
  [0, 51.4], [2.6, 46.3], [4.8, 44.4], [7.4, 43.5], [9.6, 43.1],
  [12.2, 43.1], [14.4, 43.5], [17, 43.8], [19.2, 44.4], [21.8, 46.3],
  [24, 10.9], [26.6, 6.7], [28.8, 4.2], [31.4, 2.2], [33.9, 1],
  [36.1, 0.3], [38.7, 0], [40.9, 0.3], [43.5, 0.3], [45.7, 0.3],
  [48.3, 0.3], [50.5, 0.3], [53.1, 0.3], [55.3, 0.3], [57.9, 0.3],
  [60.1, 0.3], [62.7, 0.3], [64.9, 0.3], [67.5, 0.3], [70.1, 0.3],
  [72.3, 0.3], [74.9, 0.3], [77.1, 0.3], [79.7, 0.3], [81.9, 0.3],
  [84.5, 0.3], [86.7, 0.3], [89.3, 0.3], [91.5, 0.3], [94.1, 0.3],
  [96.3, 0.3], [98.9, 1], [101.1, 1.3], [103.6, 2.6], [106.2, 4.5],
  [108.4, 7], [111, 12.1], [113.2, 45.7], [115.8, 44.4], [118, 43.5],
  [120.6, 43.1], [122.8, 43.1], [125.4, 43.5], [127.6, 43.8],
  [130.2, 44.7], [132.4, 46.6], [134.7, 52.7],
];

const SNOW_PATH_ARMCHAIR = ribbonSnowPath(ARMCHAIR_TOP_CONTOUR, 1.7);

/**
 * "Que este sobre las letras, no integrado en la letra, que tenga
 * volumen, si no parece una mancha de leche": con un relleno blanco
 * plano, la nieve se leía como si formara parte del propio contorno
 * de la letra (o del sillón) — un parche sin profundidad. Para que se
 * vea como algo posado ENCIMA, con volumen de verdad:
 *   1. una sombra proyectada (el mismo recorrido, desplazado hacia
 *      abajo y difuminado) justo debajo, como si la nieve tapara algo
 *      de luz a lo que tiene debajo — esto es lo que más vende que
 *      está por encima y no pintado en el mismo plano;
 *   2. un degradado vertical en vez de blanco liso (más brillante
 *      arriba, con un gris azulado frío abajo, en sombra propia);
 *   3. un contorno fino para que el borde no se disuelva contra el
 *      fondo oscuro.
 * Se usa igual para la nieve del sillón y la de cada letra, así que
 * vive en un componente compartido.
 */
function SnowCap({ d }: { d: string }) {
  return (
    <>
      <path d={d} transform="translate(0,1.7)" fill="rgba(10,14,25,0.45)" filter="url(#snow-shadow-blur)" />
      <path d={d} fill="url(#snow-volume)" stroke="rgba(100,116,139,0.65)" strokeWidth="1.1" />
    </>
  );
}

// "Encima de secreta pon nieve en cada letra como el sofa, pero cada
// letra por separado": un gorrito de nieve independiente para cada
// letra (no una sola franja continua de lado a lado, que es lo que se
// había quitado antes) — así se ve un hueco de verdad entre letra y
// letra, como si la nieve se hubiera posado letra a letra. Cada
// letra es su propio <tspan> (ver JSX) para poder medir su posición
// y anchura reales con getBBox() una vez montado el SVG (el ancho de
// cada letra no se puede calcular de antemano: el texto entero usa
// textLength para estirarse, así que el espaciado real depende del
// render).
const SECRETA_LETTERS = "SECRETA".split("");

// Línea base del titular dentro del SVG del logo (el "y" del <text>
// de más abajo): se usa también al calcular dónde empieza de verdad
// la tinta de cada letra (ver measure() en TopBar).
const LOGO_TITLE_BASELINE_Y = 92;

/**
 * "Es una raya y ya, no tiene la forma de la letra": una franja plana
 * del ancho entero de la letra no sigue su silueta (la "A" tiene un
 * pico, la "S"/"C"/"E" un lomo curvo, etc). Para que la nieve abrace
 * de verdad cada letra, igual que ARMCHAIR_TOP_CONTOUR abraza el
 * sillón, hay que conocer el contorno REAL de esa letra — y como el
 * texto no es una imagen fija (sale de una fuente, en el navegador de
 * quien mire la página), no se puede precalcular a mano como el
 * sillón: se dibuja la letra sola en un <canvas> oculto, se mira
 * columna a columna dónde empieza la tinta (el primer píxel con
 * alpha > 0) y eso da el contorno de verdad, con el mismo método que
 * ya usa ribbonSnowPath (y con el mismo "derretido" irregular, vía
 * esa misma función).
 *
 * `fontCss` es el font-shorthand real que usa el <tspan> (mismo
 * tamaño/familia que se ve en pantalla); `ascent`/`measuredWidth`
 * salen de CanvasRenderingContext2D.measureText() con esa misma
 * fuente. `originX`/`destWidth` son la posición y el ancho REALES de
 * la letra ya renderizada en el SVG (getBBox, con el estiramiento de
 * textLength ya aplicado) — el contorno se reescala de las unidades
 * del canvas a esas unidades para que encaje exactamente encima.
 */
function letterTopContour(
  letter: string,
  fontCss: string,
  ascent: number,
  descent: number,
  measuredWidth: number,
  originX: number,
  destWidth: number
): Array<[number, number]> {
  const SCALE = 4; // sobremuestreo para que el contorno salga suave, no a escalones
  const PAD = 3; // margen (en unidades lógicas) alrededor de la letra en el canvas
  const w = measuredWidth + PAD * 2;
  const h = ascent + descent + PAD * 2;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * SCALE));
  canvas.height = Math.max(1, Math.ceil(h * SCALE));

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  ctx.scale(SCALE, SCALE);
  ctx.font = fontCss;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(letter, PAD, ascent + PAD);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  const pw = canvas.width;
  const ph = canvas.height;

  // Algunas letras (la "R" es el caso claro) tienen un trazo que
  // nace bastante más abajo del límite superior de la letra — la
  // pata diagonal de la "R", que no sale del remate de arriba sino
  // de la mitad del cuerpo. Si se escanea toda la altura, esa
  // columna "encuentra tinta" ahí abajo y el contorno da un pico
  // flaco que baja hasta la pata, en vez de quedarse arriba del todo
  // como el resto del gorrito. Las letras de este titular son todo
  // mayúsculas sin trazos colgantes, así que basta con mirar el
  // remate: limitar el escaneo a la parte de arriba del alto de caja
  // (cap height) descarta esos trazos sueltos de más abajo.
  const maxScanRow = Math.min(ph, Math.ceil((PAD + ascent * 0.7) * SCALE));

  const samples = 16;
  const contour: Array<[number, number]> = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const logicalX = t * w;
    const col = Math.min(pw - 1, Math.max(0, Math.round(logicalX * SCALE)));

    let topRow = -1;
    for (let row = 0; row < maxScanRow; row++) {
      if (data[(row * pw + col) * 4 + 3] > 64) {
        topRow = row;
        break;
      }
    }

    if (topRow === -1) continue; // columna sin tinta (huecos reales de la letra)

    const logicalY = topRow / SCALE;
    const tInk = (logicalX - PAD) / measuredWidth;
    if (tInk < 0 || tInk > 1) continue;

    const realX = originX + tInk * destWidth;
    const realY = LOGO_TITLE_BASELINE_Y - ascent - PAD + logicalY;

    contour.push([realX, realY]);
  }

  return contour;
}

/**
 * Barra superior de la portada: logo + nombre centrados y, a la
 * derecha, el botón de "Entrar" (o "Mi cuenta" si ya hay sesión).
 * Sustituye al acceso a la cuenta que antes ocupaba la última pestaña
 * de la tarjeta (ahora esa pestaña es "Listas").
 */
export default function TopBar() {
  const { session, loading, available } = useAuth();
  const pathname = usePathname();

  const userId = session?.user.id ?? null;

  // Avisos pendientes (solicitudes, "me gusta" en tus listas…): se
  // marca el botón con una bolita y lleva directo a Notificaciones.
  const [badge, setBadge] = useState(0);

  // Nieve por letra sobre "SECRETA": se mide la posición/anchura real
  // de cada <tspan> ya renderizado (getBBox, en las unidades del
  // viewBox del logo) y, con eso, se genera el gorrito de nieve de
  // cada letra. Antes de medir no se pinta nada (null), para no
  // dibujar nieve en el sitio equivocado un instante.
  const letterRefs = useRef<(SVGTSpanElement | null)[]>([]);
  const [letterSnow, setLetterSnow] = useState<string[] | null>(null);

  useEffect(() => {
    function measure() {
      const firstEl = letterRefs.current[0];
      if (!firstEl) return;

      // Misma fuente/tamaño real que el <text> (vía getComputedStyle
      // del propio tspan), para que lo medido en el canvas oculto
      // coincida con lo que se ve en pantalla.
      const cs = getComputedStyle(firstEl);
      const fontCss = `${cs.fontSize} ${cs.fontFamily}`;
      const measureCanvas = document.createElement("canvas");
      const measureCtx = measureCanvas.getContext("2d");
      if (!measureCtx) return;
      measureCtx.font = fontCss;

      const paths = letterRefs.current.map((el, i) => {
        if (!el) return null;
        const bbox = el.getBBox();
        if (bbox.width <= 0) return null;

        const letter = SECRETA_LETTERS[i];
        const metrics = measureCtx.measureText(letter);

        const contour = letterTopContour(
          letter,
          fontCss,
          metrics.actualBoundingBoxAscent,
          metrics.actualBoundingBoxDescent,
          metrics.width,
          bbox.x,
          bbox.width
        );
        if (contour.length < 2) return null;

        return ribbonSnowPath(contour);
      });

      if (paths.every((p): p is string => p !== null)) {
        setLetterSnow(paths);
      }
    }

    // El texto usa var(--font-marquee); si la fuente aún no ha
    // cargado al montar, se mediría con la fuente de reserva (otro
    // ancho/alto) y la nieve quedaría desplazada.
    if (document.fonts?.ready) {
      document.fonts.ready.then(measure);
    } else {
      measure();
    }
  }, []);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    (async () => {
      // Una sola consulta (supabase/listas_v2.sql); si aún no existe,
      // como antes: leer todas las notificaciones y contarlas aquí.
      const quick = await fetchBadgeCount();
      const count =
        quick ??
        countBadge(await fetchNotifications(userId), await lastSeenAt());

      if (!cancelled) setBadge(count);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const showButton = available && !loading;
  const pending = userId ? badge : 0;
  const href = !session
    ? loginHref(pathname)
    : pending > 0
      ? "/mi-cuenta?tab=amigos&notificaciones=1"
      : "/mi-cuenta";
  const label = session ? "Mi cuenta" : "Entrar";

  return (
    <header className="relative z-40 w-full px-4 pt-4 md:px-6 md:pt-6">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-3 md:gap-5">
      {/* Logo + nombre: ocupan todo el ancho desde el borde de la
          tarjeta hasta el botón, con el mismo margen a cada lado (pl-3
          a la izquierda = gap-3 hasta el botón). Es un SVG con
          textLength para que el texto se estire justo a ese ancho. */}
      <Link
        href="/"
        aria-label="La Butaca Secreta"
        className="block min-w-0 flex-1 pl-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:pl-5"
      >
        <svg
          viewBox="0 0 955 100"
          className="block h-auto w-full"
          // "El sillon por arriba es recto": el icono ocupa y="0" a
          // y="100" (todo el alto del viewBox), sin margen por
          // encima, así que cualquier bulto de nieve que asome por
          // encima de y=0 chocaba con el recorte por defecto de los
          // <svg> (overflow:hidden) y se veía partido en una línea
          // recta justo en y=0 — por eso el respaldo (donde el
          // contorno real está casi pegado a y=0) se veía
          // completamente plano por arriba mientras que en las letras
          // (con más margen hasta el recorte) apenas se notaba. Sin
          // overflow:hidden, el bulto se dibuja entero, asome lo que
          // asome.
          style={{ overflow: "visible" }}
          aria-hidden="true"
        >
          {/* Mismo degradado que "empieza aquí." del titular
              (from-amber-300 via-red-500 to-red-700), solo sobre
              "SECRETA" (x ≈ 607 → 955 dentro del viewBox). */}
          <defs>
            <linearGradient
              id="topbar-secreta"
              gradientUnits="userSpaceOnUse"
              x1="607"
              y1="0"
              x2="955"
              y2="0"
            >
              <stop offset="0%" style={{ stopColor: "var(--color-amber-300)" }} />
              <stop offset="50%" style={{ stopColor: "var(--color-red-500)" }} />
              <stop offset="100%" style={{ stopColor: "var(--color-red-700)" }} />
            </linearGradient>
            {/* Ver SnowCap más arriba: degradado (volumen) + sombra
                proyectada (separación) para que la nieve se lea como
                posada encima, no integrada en el contorno. */}
            <linearGradient id="snow-volume" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#eef3f9" />
              <stop offset="100%" stopColor="#c3d2e2" />
            </linearGradient>
            <filter id="snow-shadow-blur" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="1.1" />
            </filter>
          </defs>
          <image href="/butaca-icon.png" x="0" y="0" width="135" height="100" />
          {/* Nieve acumulada sobre el sillón del logo: "nieve acumulada
              sobre el sillon del logo y sobre el titulo". Un perfil
              irregular (dos senos de distinta frecuencia, no una
              Math.random, para que el servidor y el cliente dibujen
              exactamente el mismo SVG) en vez de un bloque recto,
              como un montoncito de nieve posado encima. */}
          <SnowCap d={SNOW_PATH_ARMCHAIR} />
          <text
            x="155"
            y={LOGO_TITLE_BASELINE_Y}
            textLength="800"
            lengthAdjust="spacingAndGlyphs"
            fontSize="120"
            style={{ fontFamily: "var(--font-marquee)" }}
            fill="#ffffff"
          >
            LA BUTACA{" "}
            {SECRETA_LETTERS.map((letter, i) => (
              <tspan
                key={i}
                ref={(el) => {
                  letterRefs.current[i] = el;
                }}
                fill="url(#topbar-secreta)"
              >
                {letter}
              </tspan>
            ))}
          </text>
          {/* Nieve sobre "SECRETA", letra a letra (ver letterSnowPath
              más arriba): un gorrito independiente por letra, con un
              hueco real entre ellas, no una única franja continua. */}
          {letterSnow?.map((d, i) => <SnowCap key={i} d={d} />)}
        </svg>
      </Link>

      <div className="flex shrink-0 justify-end">
        {showButton && (
          <a
            href={href}
            aria-label={pending > 0 ? `${label}, ${pending} notificaciones` : label}
            className="relative flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-2 py-1.5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4"
          >
            <AccountIcon />
            <span className="text-xs sm:text-sm">{label}</span>
            {pending > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
                {pending > 9 ? "9+" : pending}
              </span>
            )}
          </a>
        )}
      </div>
      </div>
    </header>
  );
}
