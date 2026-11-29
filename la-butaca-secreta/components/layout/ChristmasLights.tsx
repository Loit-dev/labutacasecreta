"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "Las esquinas no estan unidas, y no se ve el doble hilo, ni se ven
 * curvas naturales ni parece un cable real": las versiones anteriores
 * rellenaban cada lado de la caja con un <pattern> de SVG repetido por
 * separado (arriba/abajo/izquierda/derecha), así que en las esquinas
 * el cable de un lado no tenía ni idea de dónde terminaba el del
 * lado siguiente — no podían encajar.
 *
 * Esta versión mide la caja de verdad (ResizeObserver, por si cambia
 * de alto al cambiar de pestaña) y dibuja el cable como UN solo
 * recorrido continuo por el contorno redondeado de la caja —lados
 * rectos con arcos de verdad en las esquinas (comandos "A" de SVG),
 * así que no hay costura— con una combadura suave (curvas
 * cuadráticas, sin tirones) entre bombilla y bombilla. La posición de
 * cada bombilla, su combado, su ángulo y su color salen de una función
 * de hash determinista (mismo resultado en servidor y cliente) en vez
 * de un patrón que se repite cada pocos píxeles, así que no se nota
 * "cuadriculado". El cable se dibuja dos veces con un desplazamiento
 * mínimo (dos trazos en paralelo, como un cable de dos hilos
 * trenzados) en vez de una única línea plana.
 */

const BULB_COLORS = ["#ef4444", "#3b82f6", "#f59e0b", "#22c55e"];

// Hash determinista (mismo patrón que un "ruido" barato de shader):
// nada de Math.random(), para que el servidor y el cliente dibujen
// exactamente lo mismo.
function hash(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// "El cable debe ir sobre la linea no al lado": antes el cable se
// dibujaba desplazado por fuera del borde de la caja (con un hueco
// visible entre la línea de la caja y el cable). OUTSET ahora es casi
// 0: el cable se dibuja prácticamente ENCIMA del propio borde
// redondeado de la caja, no al lado.
const OUTSET = 0.5;
const CORNER_MARGIN_EXTRA = 3; // casi sin margen: ahora hay bombillas propias en la curva

type Bulb = {
  x: number;
  y: number;
  rotation: number;
  hang: number;
  color: string;
  delay: string;
  // "Luces a ambos lados del cable": la mitad, más o menos, cuelgan
  // hacia su lado habitual y la otra mitad hacia el lado contrario
  // (giradas 180°), para que no quede todo en una sola fila.
  flip: boolean;
};

type Garland = { d: string; d2: string; bulbs: Bulb[] };

/**
 * "Las lineas no deben ser iguales": antes las dos tiras del hilo
 * doble eran el MISMO trazado "d", solo desplazado unos px — a
 * cualquier zoom se nota que es una copia calcada. Esta función
 * genera un segundo contorno (incluidas las esquinas, ligeramente
 * más cerradas) con su propia combadura irregular, a partir de una
 * semilla distinta (`seed`), para que las dos hebras del cable se
 * separen y se crucen de forma natural en vez de ir siempre en
 * paralelo exacto.
 */
function buildWireVariant(w: number, h: number, seed: number): string {
  const R = Math.max(8, Math.min(28, w / 2 - OUTSET - 2, h / 2 - OUTSET - 2)) - 0.6;
  const x0 = -OUTSET;
  const y0 = -OUTSET;
  const x1 = w + OUTSET;
  const y1 = h + OUTSET;

  let gi = seed;

  function edge(
    axis: "x" | "y",
    fixed: number,
    from: number,
    to: number,
    perp: [number, number]
  ): string {
    const dir = to > from ? 1 : -1;
    const len = Math.abs(to - from);
    const margin = R + CORNER_MARGIN_EXTRA;
    const usable = Math.max(0, len - margin * 2);

    const positions: number[] = [];
    let d = 0;
    while (d < usable) {
      const gap = 26 + hash(gi * 7 + 97) * 24;
      gi++;
      d += gap;
      if (d < usable) positions.push(margin + d);
    }

    const point = (t: number): [number, number] =>
      axis === "x" ? [from + dir * t, fixed] : [fixed, from + dir * t];

    let path = "";
    let prev: [number, number] = point(0);

    const seg = (cur: [number, number]) => {
      const sagMag = 5 + hash(gi * 5 + 11) * 11;
      const midX = (prev[0] + cur[0]) / 2 + perp[0] * sagMag;
      const midY = (prev[1] + cur[1]) / 2 + perp[1] * sagMag;
      path += ` Q${midX.toFixed(1)},${midY.toFixed(1)} ${cur[0].toFixed(1)},${cur[1].toFixed(1)}`;
      gi++;
      prev = cur;
    };

    for (const t of positions) seg(point(t));
    seg(point(len));

    return path;
  }

  let d = `M${(x0 + R).toFixed(1)},${y0.toFixed(1)}`;
  d += edge("x", y0, x0 + R, x1 - R, [0, 1]);
  d += ` A${R},${R} 0 0 1 ${x1.toFixed(1)},${(y0 + R).toFixed(1)}`;
  d += edge("y", x1, y0 + R, y1 - R, [1, 0]);
  d += ` A${R},${R} 0 0 1 ${(x1 - R).toFixed(1)},${y1.toFixed(1)}`;
  d += edge("x", y1, x1 - R, x0 + R, [0, 1]);
  d += ` A${R},${R} 0 0 1 ${x0.toFixed(1)},${(y1 - R).toFixed(1)}`;
  d += edge("y", x0, y1 - R, y0 + R, [-1, 0]);
  d += ` A${R},${R} 0 0 1 ${(x0 + R).toFixed(1)},${y0.toFixed(1)}`;

  return d;
}

/**
 * Construye el contorno completo (con esquinas redondeadas de verdad)
 * más las bombillas, para una caja de w×h reales en píxeles.
 */
function buildGarland(w: number, h: number): Garland {
  const R = Math.max(8, Math.min(28, w / 2 - OUTSET - 2, h / 2 - OUTSET - 2));
  const x0 = -OUTSET;
  const y0 = -OUTSET;
  const x1 = w + OUTSET;
  const y1 = h + OUTSET;

  const bulbs: Bulb[] = [];
  let gi = 0; // índice global para el hash — no se reinicia en cada lado,
  // así el patrón no se repite de un lado a otro.

  function nextBulb(x: number, y: number): Bulb {
    const h1 = hash(gi * 3 + 1);
    const h2 = hash(gi * 3 + 2);
    const h3 = hash(gi * 3 + 3);
    const h4 = hash(gi * 3 + 4);
    const h5 = hash(gi * 3 + 5);
    gi++;
    return {
      x,
      y,
      rotation: -20 + h1 * 40,
      hang: 3 + h2 * 6,
      color: BULB_COLORS[Math.floor(h3 * BULB_COLORS.length)],
      delay: `${(h4 * 1.8).toFixed(2)}s`,
      flip: h5 > 0.55,
    };
  }

  // Recorre un lado recto de `from` a `to` (en línea, en el eje que
  // varía), colocando bombillas a huecos irregulares (vía hash) y
  // devolviendo el trozo de "d" (curvas cuadráticas con combado hacia
  // `perp`, también de magnitud irregular) que las une.
  function edge(
    axis: "x" | "y",
    fixed: number,
    from: number,
    to: number,
    perp: [number, number]
  ): string {
    const dir = to > from ? 1 : -1;
    const len = Math.abs(to - from);
    const margin = R + CORNER_MARGIN_EXTRA;
    const usable = Math.max(0, len - margin * 2);

    const positions: number[] = [];
    let d = 0;
    while (d < usable) {
      const gap = 22 + hash(gi * 7 + 97) * 20;
      gi++;
      d += gap;
      if (d < usable) positions.push(margin + d);
    }

    const point = (t: number): [number, number] =>
      axis === "x" ? [from + dir * t, fixed] : [fixed, from + dir * t];

    let path = "";
    let prev: [number, number] = point(0);

    for (const t of positions) {
      const cur = point(t);
      const sagMag = 7 + hash(gi * 5 + 11) * 9;
      const midX = (prev[0] + cur[0]) / 2 + perp[0] * sagMag;
      const midY = (prev[1] + cur[1]) / 2 + perp[1] * sagMag;
      path += ` Q${midX.toFixed(1)},${midY.toFixed(1)} ${cur[0].toFixed(1)},${cur[1].toFixed(1)}`;
      const b = nextBulb(cur[0], cur[1]);
      bulbs.push(b);
      prev = cur;
    }

    const end = point(len);
    const sagMag = 7 + hash(gi * 5 + 11) * 9;
    const midX = (prev[0] + end[0]) / 2 + perp[0] * sagMag;
    const midY = (prev[1] + end[1]) / 2 + perp[1] * sagMag;
    path += ` Q${midX.toFixed(1)},${midY.toFixed(1)} ${end[0].toFixed(1)},${end[1].toFixed(1)}`;

    return path;
  }

  // "Añade mas luces en las esquinas": antes las esquinas se quedaban
  // completamente peladas (el margen las dejaba fuera de las
  // bombillas de los lados rectos). Esta función coloca un par de
  // bombillas directamente sobre el propio arco de la esquina
  // (mismo centro y radio que el comando "A" del trazado, así que
  // caen exactamente encima del cable, no al lado) con un pequeño
  // jitter determinista para que no queden las dos siempre en el
  // mismo sitio relativo.
  function cornerBulbs(cx: number, cy: number, angleStart: number, angleEnd: number) {
    for (const t of [0.3, 0.68]) {
      const jitter = hash(gi * 11 + 211) - 0.5;
      gi++;
      const angleDeg = angleStart + (angleEnd - angleStart) * (t + jitter * 0.18);
      const angle = (angleDeg * Math.PI) / 180;
      bulbs.push(nextBulb(cx + R * Math.cos(angle), cy + R * Math.sin(angle)));
    }
  }

  // Arranca justo después de la esquina superior izquierda y recorre
  // en el sentido de las agujas del reloj: arriba → esquina → derecha
  // → esquina → abajo → esquina → izquierda → esquina (vuelve al
  // punto de partida).
  let d = `M${(x0 + R).toFixed(1)},${y0.toFixed(1)}`;

  d += edge("x", y0, x0 + R, x1 - R, [0, 1]); // arriba, combado hacia abajo
  d += ` A${R},${R} 0 0 1 ${x1.toFixed(1)},${(y0 + R).toFixed(1)}`; // esquina sup. der.
  cornerBulbs(x1 - R, y0 + R, -90, 0);

  d += edge("y", x1, y0 + R, y1 - R, [1, 0]); // derecha, combado hacia fuera
  d += ` A${R},${R} 0 0 1 ${(x1 - R).toFixed(1)},${y1.toFixed(1)}`; // esquina inf. der.
  cornerBulbs(x1 - R, y1 - R, 0, 90);

  d += edge("x", y1, x1 - R, x0 + R, [0, 1]); // abajo, combado hacia abajo
  d += ` A${R},${R} 0 0 1 ${x0.toFixed(1)},${(y1 - R).toFixed(1)}`; // esquina inf. izq.
  cornerBulbs(x0 + R, y1 - R, 90, 180);

  d += edge("y", x0, y1 - R, y0 + R, [-1, 0]); // izquierda, combado hacia fuera
  d += ` A${R},${R} 0 0 1 ${(x0 + R).toFixed(1)},${y0.toFixed(1)}`; // esquina sup. izq. (cierra)
  cornerBulbs(x0 + R, y0 + R, 180, 270);

  // Segunda hebra: su propio contorno, con su propia combadura
  // irregular (semilla distinta), no una copia calcada de `d`.
  const d2 = buildWireVariant(w, h, 4096);

  return { d, d2, bulbs };
}

/**
 * Una bombilla en forma de gota colgando del cable: casquillo gris
 * arriba, cristal de color y un brillo difuminado alrededor. La
 * mayoría "cuelga hacia abajo" (como tiraría de verdad la gravedad),
 * solo con un pequeño giro para que no queden todas en el mismo
 * ángulo; las marcadas como `flip` están giradas 180° y desplazadas
 * al lado contrario del cable, para que haya luces a ambos lados.
 */
function BulbIcon({ x, y, rotation, hang, color, delay, flip, glowId }: Bulb & { glowId: string }) {
  const effRotation = flip ? rotation + 180 : rotation;
  const effY = flip ? y - hang : y + hang;

  return (
    <g transform={`translate(${x},${effY}) rotate(${effRotation})`}>
      {/* "Alade un pequeño glow a las luces": un halo difuminado de
          verdad (feGaussianBlur, ver <filter id="xmas-glow-blur">),
          no solo el degradado radial de antes, que se veía
          demasiado plano/con borde duro. */}
      <circle
        cx={0}
        cy={6}
        r={8}
        fill={`url(#${glowId})`}
        filter="url(#xmas-glow-blur)"
        className="christmas-bulb"
        style={{ animationDelay: delay }}
      />
      <rect x={-2} y={-3} width={4} height={3.5} rx={1} fill="#57534e" />
      <path
        d="M-4,0.5 C-4,-2 4,-2 4,0.5 C4,4.5 2,9.5 0,11.5 C-2,9.5 -4,4.5 -4,0.5 Z"
        fill={color}
      />
      <ellipse cx={-1.4} cy={2} rx={1.1} ry={1.6} fill="#fff" opacity="0.55" />
    </g>
  );
}

function GarlandSvg({ width, height }: { width: number; height: number }) {
  const { d, d2, bulbs } = buildGarland(width, height);

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute select-none"
      style={{
        left: -OUTSET,
        top: -OUTSET,
        width: width + OUTSET * 2,
        height: height + OUTSET * 2,
        overflow: "visible",
      }}
      viewBox={`${-OUTSET} ${-OUTSET} ${width + OUTSET * 2} ${height + OUTSET * 2}`}
    >
      <defs>
        {BULB_COLORS.map((color, i) => (
          <radialGradient key={color} id={`xmas-glow-${i}`}>
            <stop offset="0%" stopColor={color} stopOpacity="0.55" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        ))}
        <filter id="xmas-glow-blur" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      {/* Doble hilo: "las lineas no deben ser iguales" — ya no es el
          mismo trazado "d" copiado con un desplazamiento (se notaba
          calcado), sino dos contornos construidos por separado
          (d y d2, ver buildWireVariant), cada uno con su propia
          combadura irregular, así que las dos hebras se separan y
          se cruzan de forma natural en vez de ir siempre en
          paralelo exacto. */}
      <path
        d={d}
        fill="none"
        stroke="rgba(87,83,78,0.85)"
        strokeWidth="1.4"
        transform="translate(1.1,-0.9)"
      />
      <path
        d={d2}
        fill="none"
        stroke="rgba(168,162,158,0.75)"
        strokeWidth="1.1"
        transform="translate(-1.1,0.9)"
      />
      {bulbs.map((b, i) => (
        <BulbIcon
          key={i}
          {...b}
          glowId={`xmas-glow-${BULB_COLORS.indexOf(b.color)}`}
        />
      ))}
    </svg>
  );
}

export default function ChristmasLights() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ w: width, h: height });
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-40 select-none"
    >
      {size && size.w > 0 && size.h > 0 && (
        <GarlandSvg width={size.w} height={size.h} />
      )}
    </div>
  );
}
