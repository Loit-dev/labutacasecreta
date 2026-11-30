/**
 * Dibuja la imagen de cierre del Resumen Anual ("Wrapped") en un
 * canvas: mismo formato 9:16 (1080×1920) y mismo fondo cinematográfico
 * que el resto de imágenes para compartir de la web (lib/shareImage.ts,
 * de donde se reutiliza el fondo/viñeteado y la carga de imágenes),
 * para que se reconozca de un vistazo que es de la web. En vez del
 * muro de 8 pósters, 3 "destacados" (mejor valorada, última vista,
 * primera del año) con su etiqueta encima; debajo, un gráfico de
 * barras con los géneros favoritos (no un calendario de 12 meses: con
 * una web que lleva solo un par de meses, un gráfico mes a mes sale
 * casi vacío y no cuenta nada; el reparto por género sí tiene sentido
 * desde el primer día); luego hasta 3 medallas de los logros
 * destacados del año (mismos colores de nivel que components/
 * achievements/Medal.tsx, simplificados a un círculo — sin la gema de
 * Diamante — para que se puedan dibujar en canvas); dos filas de
 * cifras (títulos/género/racha, y horas de pantalla/logros — con una
 * 3ª cifra de compatibilidad de grupo si hay amigos con compatibilidad
 * calculable, hooks/useWrappedFriendsGroup.ts); y el
 * "dato curioso" de comparativa con la comunidad como tarjeta (no
 * texto suelto), con el mismo tratamiento de más presencia que el
 * resto del Resumen.
 */

import {
  BACKDROP_FILES,
  SHARE_HEIGHT,
  SHARE_WIDTH,
  drawBackdrop,
  loadImage,
  wrapLines,
  type DrawableImage,
} from "./shareImage";
import { yearCommunityLine } from "./wrappedExtras";

export type SpotlightPoster = {
  url: string;
  /** Etiqueta corta sobre el póster, p. ej. "Mejor valorada". */
  label: string;
  /** Detalle opcional bajo la etiqueta (fecha, estrellas…). */
  detail?: string;
};

export type ShareGenreShare = {
  name: string;
  percent: number;
};

export type ShareAchievementHighlight = {
  familyName: string;
  tierName: string;
  /** 1 (Bronce) a 5 (Diamante) — igual que Tier en lib/achievements/catalog.ts, sin el 0 (no empezado). */
  level: number;
};

export type WrappedShareOptions = {
  siteName: string;
  siteUrl: string;
  year: number;
  displayName?: string;
  totalWatched: number;
  topGenreName?: string;
  longestStreak: number;
  /** Horas aprox. de pantalla este año (estimación, ver lib/wrapped.ts). */
  approxHours?: number;
  /** Insignias desbloqueadas de siempre (no solo este año). */
  achievementsTotalUnlocked?: number;
  /** Media de compatibilidad con el grupo de amigos (hooks/useWrappedFriendsGroup.ts); sin amigos con compatibilidad calculable, se omite la cifra. */
  groupCompatibilityPercent?: number;
  /** Nº de cuentas distintas detrás de `totalWatched` (solo tiene sentido para el Resumen de la comunidad, CommunityWrappedScreen.tsx: un "Resumen" de una sola cuenta no necesita decir cuántas cuentas hay). Añade una 3ª columna "CUENTAS" a la primera fila de cifras; sin este dato, esa fila se queda en 2 columnas como siempre. */
  totalAccounts?: number;
  /** Hasta 2 datos sueltos adicionales para la 2ª fila de cifras (p. ej. el día pico y el reparto pelis/series del Resumen de la comunidad) — la 1ª imagen del Resumen personal no usa este campo, así que para esa no cambia nada. */
  extraStats?: { label: string; value: string; color?: string }[];
  /** Datos de my_year_rank (supabase/resumen.sql) para el "dato curioso" de comparativa con la comunidad; sin los tres, se omite esa tarjeta. */
  communityPercentile?: number;
  communityTotalUsers?: number;
  communityMine?: number;
  /** Top géneros del año (WrappedStats.topGenres), ya ordenados de más a menos, para el gráfico de barras. */
  topGenres?: ShareGenreShare[];
  /**
   * TODOS los géneros del año (no solo el top 3 de topGenres), de más
   * a menos vistos, para dibujar el mismo gráfico de "montañas" que
   * la pantalla en vivo (GenreMountainChart, CommunityWrappedScreen.tsx)
   * — a petición explícita ("tambien quiero que se vean los generos
   * con el grafico, no solo las barras"). Se dibuja ADEMÁS de las
   * barras de topGenres, no en su lugar: campo opcional, solo lo usa
   * el Resumen de la comunidad por ahora.
   */
  genreMountain?: { name: string; count: number }[];
  /** Hasta 3 logros destacados del año (WrappedStats.achievementsThisYear), más reciente primero. */
  achievementHighlights?: ShareAchievementHighlight[];
  /** Hasta 3 pósters destacados (no el muro completo), con su etiqueta. */
  spotlightPosters: SpotlightPoster[];
  /**
   * Hasta 2 personas destacadas (actor/actriz y director/a más
   * repetidos) con su foto circular, como en la pantalla en vivo
   * (PersonAvatar, components/wrapped/WrappedScreen.tsx y
   * CommunityWrappedScreen.tsx) — campo opcional, solo lo usa el
   * Resumen de la comunidad por ahora (a petición explícita: "todos
   * esas fotos en las tarjetas de compartir imagen"), el personal no
   * cambia.
   */
  personHighlights?: { name: string; label: string; photoUrl?: string }[];
  fontFamily?: string;
  logo?: DrawableImage | null;
  backdrops?: (DrawableImage | null)[];
  /** Imágenes ya cargadas de spotlightPosters, mismo orden (las rellena createWrappedShareImage). */
  posters?: (DrawableImage | null)[];
  /** Imágenes ya cargadas de personHighlights, mismo orden (las rellena createWrappedShareImage). */
  personPhotos?: (DrawableImage | null)[];
};

/**
 * Misma función que en CommunityWrappedScreen.tsx (duplicada, no
 * importada: ese archivo es de componente de React/SVG y este es
 * canvas 2D puro, sin nada en común que merezca extraerse). Reparte
 * en bloques de tamaño variable en vez de alternar punto a punto, así
 * la curva mezcla picos sueltos, tramos llanos y curvas de distinta
 * longitud en vez de un zigzag regular en sierra.
 */
function organicOrder<T>(rankedDesc: T[]): T[] {
  const n = rankedDesc.length;

  if (n <= 2) return rankedDesc;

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
        result.push(rankedDesc[lo]);
        lo--;
      }
    }

    fromHigh = !fromHigh;
  }

  return result;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Mismos degradados de nivel que components/achievements/Medal.tsx
// (TIER_STYLE) — no cambiar sin actualizar ese componente también.
// Simplificado a un círculo (sin la gema hexagonal de Diamante) por
// ser más sencillo de dibujar en canvas.
const TIER_MEDAL_STYLE: Record<
  number,
  { from: string; to: string; border: string; glyph: string; label: string }
> = {
  1: {
    from: "#fb923c",
    to: "#9a3412",
    border: "rgba(251,146,60,0.7)",
    glyph: "#ffffff",
    label: "#fb923c",
  },
  2: {
    from: "#f4f4f5",
    to: "#a1a1aa",
    border: "rgba(228,228,231,0.7)",
    glyph: "#1c1917",
    label: "#e4e4e7",
  },
  3: {
    from: "#fde047",
    to: "#ca8a04",
    border: "rgba(250,204,21,0.7)",
    glyph: "#1c1917",
    label: "#facc15",
  },
  4: {
    from: "#f0f9ff",
    to: "#7dd3fc",
    border: "rgba(125,211,252,0.75)",
    glyph: "#0c4a6e",
    label: "#7dd3fc",
  },
  5: {
    from: "#f5f3ff",
    to: "#67e8f9",
    border: "rgba(196,181,253,0.8)",
    glyph: "#312e81",
    label: "#c4b5fd",
  },
};

function glassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  roundedRect(ctx, x, y, w, h, 28);
  ctx.fillStyle = "rgba(24,24,27,0.55)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * Dibuja la imagen completa y devuelve el alto de contenido real que
 * ha ocupado (borde inferior del pie + margen). Con el Resumen de la
 * comunidad, que añade secciones que el Resumen personal no lleva
 * (gráfico de montañas, actor/director repetidos…), el contenido ya
 * no cabe siempre en el alto fijo de Stories (1080×1920): "la imagen
 * se ve cortada por abajo", a petición explícita. En vez de alargar
 * SHARE_HEIGHT (constante compartida con otros 5 generadores de
 * imagen que si caben en 1920 y no deben cambiar), createWrappedShareImage
 * hace una pasada de "medición" con esta misma función para saber
 * cuánto alto hace falta, y luego la llama otra vez sobre un lienzo ya
 * del alto correcto — ver más abajo.
 */
export function drawWrappedShareImage(
  ctx: CanvasRenderingContext2D,
  options: WrappedShareOptions,
  // Alto real del lienzo donde se está dibujando (puede ser mayor que
  // SHARE_HEIGHT, ver arriba): solo se usa para pasárselo a
  // drawBackdrop y que el fondo cubra todo el lienzo, no para ningún
  // cálculo de posición del contenido (esos son todos de arriba a
  // abajo, independientes del alto total).
  canvasHeight: number = SHARE_HEIGHT
): number {
  const font =
    options.fontFamily ||
    "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

  const W = SHARE_WIDTH;

  drawBackdrop(ctx, options, canvasHeight);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";

  // ---------- Logo ----------
  const logo = options.logo;

  if (logo && logo.width > 0 && logo.height > 0) {
    const logoH = 120;
    const logoW = (logo.width / logo.height) * logoH;

    ctx.drawImage(logo, W / 2 - logoW / 2, 110, logoW, logoH);
  } else {
    ctx.fillStyle = "#ef4444";
    ctx.font = `800 30px ${font}`;
    ctx.fillText(options.siteName.toUpperCase(), W / 2, 190);
  }

  // ---------- Titular: una sola línea, en mayúsculas, con el año en
  // un tamaño mayor que el resto (no un logotype de 2 líneas). ----------
  const yearText = String(options.year);

  const headlineSegments: { text: string; big?: boolean }[] =
    options.displayName
      ? [
          { text: "EL " },
          { text: yearText, big: true },
          { text: ` DE ${options.displayName.toUpperCase()}` },
        ]
      : [{ text: "MI " }, { text: yearText, big: true }, { text: " EN CINE." }];

  const BIG_SCALE = 1.32;

  const measureHeadline = (size: number) =>
    headlineSegments.reduce((total, seg) => {
      const segSize = seg.big ? size * BIG_SCALE : size;

      ctx.font = `${seg.big ? 900 : 800} ${segSize}px ${font}`;

      return total + ctx.measureText(seg.text).width;
    }, 0);

  let titleSize = 68;

  while (titleSize > 32 && measureHeadline(titleSize) > W - 110) {
    titleSize -= 2;
  }

  const bigSize = titleSize * BIG_SCALE;
  const titleTop = 258;
  const titleBaselineY = titleTop + bigSize * 0.8;
  const totalHeadlineWidth = measureHeadline(titleSize);

  const gradient = ctx.createLinearGradient(
    W / 2 - totalHeadlineWidth / 2,
    0,
    W / 2 + totalHeadlineWidth / 2,
    0
  );

  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.55, "#ffffff");
  gradient.addColorStop(1, "#fb923c");

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 24;
  ctx.textAlign = "left";
  ctx.fillStyle = gradient;

  let headlineCursorX = W / 2 - totalHeadlineWidth / 2;

  headlineSegments.forEach((seg) => {
    const segSize = seg.big ? bigSize : titleSize;

    ctx.font = `${seg.big ? 900 : 800} ${segSize}px ${font}`;
    ctx.fillText(seg.text, headlineCursorX, titleBaselineY);
    headlineCursorX += ctx.measureText(seg.text).width;
  });

  ctx.restore();
  ctx.textAlign = "center";

  const titleBottom = titleBaselineY;

  ctx.fillStyle = "#e4e4e7";
  ctx.font = `500 32px ${font}`;
  ctx.fillText(
    `${options.siteName} · Resumen ${options.year}`,
    W / 2,
    titleBottom + 52
  );

  // ---------- Pósters destacados (3, no el muro completo) ----------
  const gridX = 70;
  const gridW = W - 140;
  const spotlightTop = titleBottom + 110;
  const spotlightGap = 20;
  const spotlightPosters = options.spotlightPosters;
  const spotlightCount = spotlightPosters.length;
  // El tamaño de cada póster se calcula siempre a 3 columnas, aunque
  // haya menos (cuentas nuevas con pocos títulos vistos): si no, un
  // único póster ocuparía todo el ancho y saldría desproporcionado,
  // empujando el resto de la imagen mucho más abajo.
  const SPOTLIGHT_REFERENCE_COLS = 3;
  const spotlightW =
    (gridW - spotlightGap * (SPOTLIGHT_REFERENCE_COLS - 1)) /
    SPOTLIGHT_REFERENCE_COLS;
  const posterH = spotlightCount > 0 ? spotlightW * 1.4 : 0;
  const spotlightRowW =
    spotlightCount * spotlightW + (spotlightCount - 1) * spotlightGap;
  const spotlightRowX = gridX + (gridW - spotlightRowW) / 2;

  const loadedPosters = options.posters ?? [];

  spotlightPosters.forEach((pick, i) => {
    const x = spotlightRowX + i * (spotlightW + spotlightGap);
    const y = spotlightTop;
    const poster = loadedPosters[i];

    ctx.save();
    roundedRect(ctx, x, y, spotlightW, posterH, 20);
    ctx.clip();

    if (poster && poster.width > 0 && poster.height > 0) {
      const scale = Math.max(spotlightW / poster.width, posterH / poster.height);

      ctx.drawImage(
        poster,
        x + spotlightW / 2 - (poster.width * scale) / 2,
        y + posterH / 2 - (poster.height * scale) / 2,
        poster.width * scale,
        poster.height * scale
      );
    } else {
      const fallback = ctx.createLinearGradient(0, y, 0, y + posterH);

      fallback.addColorStop(0, "#27272a");
      fallback.addColorStop(1, "#18181b");

      ctx.fillStyle = fallback;
      ctx.fillRect(x, y, spotlightW, posterH);
    }

    // Sombreado inferior casi opaco (no solo un degradado suave) para
    // que la etiqueta se lea bien encima de CUALQUIER póster, por
    // claro o recargado que sea — antes se perdía contra pósters
    // luminosos.
    const shadeH = 132;
    const shade = ctx.createLinearGradient(
      0,
      y + posterH - shadeH,
      0,
      y + posterH
    );

    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(0.3, "rgba(0,0,0,0.6)");
    shade.addColorStop(1, "rgba(0,0,0,0.94)");
    ctx.fillStyle = shade;
    ctx.fillRect(x, y + posterH - shadeH, spotlightW, shadeH);

    ctx.restore();

    roundedRect(ctx, x + 1, y + 1, spotlightW - 2, posterH - 2, 20);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#fde047";
    ctx.font = `800 24px ${font}`;

    const [labelLine = pick.label] = wrapLines(
      (text) => ctx.measureText(text).width,
      pick.label.toUpperCase(),
      spotlightW - 20,
      1
    );

    ctx.fillText(labelLine, x + spotlightW / 2, y + posterH - 62);

    if (pick.detail) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 21px ${font}`;
      ctx.fillText(pick.detail, x + spotlightW / 2, y + posterH - 28);
    }
  });

  const spotlightBottom = spotlightTop + posterH;

  // ---------- Gráfico: géneros favoritos ----------
  let chartBottom = spotlightBottom;

  // Como mucho 3 (no los 5 de la pantalla en vivo): con los pósters, el
  // gráfico y encima las medallas, no sobra alto para más filas.
  const topGenres = (options.topGenres ?? []).slice(0, 3);

  if (topGenres.length > 0) {
    const chartTop = spotlightBottom + 70;
    const rowH = 50;
    const rowGap = 12;
    const maxPercent = Math.max(...topGenres.map((g) => g.percent), 1);

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 22px ${font}`;
    // "No pongas tu genero favorito eso es de la comunidad": mismo
    // motivo que el rótulo "GÉNERO TOP" de más abajo.
    ctx.fillText("GÉNEROS FAVORITOS DE LA COMUNIDAD", W / 2, chartTop - 18);

    topGenres.forEach((genre, i) => {
      const y = chartTop + i * (rowH + rowGap);

      roundedRect(ctx, gridX, y, gridW, rowH, rowH / 2);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();

      const fillW = Math.max(rowH, (genre.percent / maxPercent) * gridW);

      ctx.save();
      roundedRect(ctx, gridX, y, gridW, rowH, rowH / 2);
      ctx.clip();

      const barGradient = ctx.createLinearGradient(gridX, 0, gridX + fillW, 0);

      if (i === 0) {
        barGradient.addColorStop(0, "#dc2626");
        barGradient.addColorStop(1, "#f59e0b");
      } else {
        barGradient.addColorStop(0, "rgba(220,38,38,0.38)");
        barGradient.addColorStop(1, "rgba(251,146,60,0.5)");
      }

      ctx.fillStyle = barGradient;
      ctx.fillRect(gridX, y, fillW, rowH);
      ctx.restore();

      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 24px ${font}`;

      const [genreLine = genre.name] = wrapLines(
        (text) => ctx.measureText(text).width,
        genre.name,
        gridW - 150,
        1
      );

      ctx.fillText(genreLine, gridX + 24, y + rowH / 2 + 8);

      ctx.textAlign = "right";
      ctx.fillStyle = i === 0 ? "#fde68a" : "#d4d4d8";
      ctx.font = `800 22px ${font}`;
      ctx.fillText(
        `${Math.round(genre.percent)}%`,
        gridX + gridW - 24,
        y + rowH / 2 + 7
      );
    });

    ctx.textAlign = "center";

    chartBottom =
      chartTop + topGenres.length * rowH + (topGenres.length - 1) * rowGap;
  }

  // ---------- Gráfico de "montañas": TODOS los géneros ----------
  // Mismo gráfico que GenreMountainChart (CommunityWrappedScreen.tsx),
  // trasladado a canvas 2D en vez de SVG — no se había actualizado
  // junto con la pantalla en vivo, así que llevaba la versión antigua
  // (curva Bézier, azul, orden estricto de más a menos, sin eje X) de
  // antes de los últimos ajustes pedidos. Ahora coincide: línea recta
  // (no curva), eje X con el nombre de cada género debajo de su punto,
  // naranja/rojo en vez de azul/ámbar, y orden `organicOrder` (picos
  // sueltos, tramos llanos, curvas de distinta longitud — no un
  // zigzag regular en sierra).
  const genreMountain = organicOrder(options.genreMountain ?? []);

  if (genreMountain.length > 0) {
    const mountainTop = chartBottom + 56;
    const mountainH = 220;
    // Debajo de la curva: eje X + nombres de género girados. A más
    // géneros, nombres más apretados, pero siempre el mismo ángulo.
    const axisLabelH = 170;
    const maxCount = Math.max(...genreMountain.map((g) => g.count), 1);

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 22px ${font}`;
    ctx.fillText(
      `TODOS LOS GÉNEROS (${genreMountain.length})`,
      W / 2,
      mountainTop - 18
    );

    const points = genreMountain.map((g, i) => {
      const x =
        genreMountain.length === 1
          ? gridX + gridW / 2
          : gridX + (i / (genreMountain.length - 1)) * gridW;
      const y =
        mountainTop +
        mountainH -
        (g.count / maxCount) * (mountainH - 24);

      return { x, y };
    });

    const axisY = mountainTop + mountainH;

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach((p, i) => {
      if (i === 0) return;
      ctx.lineTo(p.x, p.y);
    });

    const areaGradient = ctx.createLinearGradient(0, mountainTop, 0, axisY);

    areaGradient.addColorStop(0, "rgba(251,146,60,0.4)");
    areaGradient.addColorStop(1, "rgba(251,146,60,0.02)");

    ctx.lineTo(points[points.length - 1].x, axisY);
    ctx.lineTo(points[0].x, axisY);
    ctx.closePath();
    ctx.fillStyle = areaGradient;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach((p, i) => {
      if (i === 0) return;
      ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    // Eje X: línea horizontal + un nombre de género por punto, girado
    // (si no, con 15-20 géneros reales los nombres se solapan).
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gridX, axisY);
    ctx.lineTo(gridX + gridW, axisY);
    ctx.stroke();

    ctx.font = `700 17px ${font}`;
    ctx.fillStyle = "#cbd5e1";
    points.forEach((p, i) => {
      ctx.save();
      ctx.translate(p.x, axisY + 14);
      ctx.rotate((-60 * Math.PI) / 180);
      ctx.textAlign = "right";
      ctx.fillText(genreMountain[i].name, 0, 0);
      ctx.restore();
    });

    // Los 3 puntos más altos por valor se resaltan en rojo, sea cual
    // sea su posición en el eje X (no hace falta que queden juntos).
    const topIndexes = new Set(
      genreMountain
        .map((g, i) => ({ i, count: g.count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map(({ i }) => i)
    );

    points.forEach((p, i) => {
      const isTop = topIndexes.has(i);

      ctx.beginPath();
      ctx.arc(p.x, p.y, isTop ? 9 : 5, 0, Math.PI * 2);
      ctx.fillStyle = isTop ? "#ef4444" : "#fb923c";
      ctx.fill();
    });

    ctx.textAlign = "center";

    chartBottom = axisY + axisLabelH;
  }

  // ---------- Medallas de logros destacados ----------
  let medalsBottom = chartBottom;

  const achievementHighlights = (options.achievementHighlights ?? []).slice(
    0,
    3
  );

  if (achievementHighlights.length > 0) {
    const medalsTop = chartBottom + 60;
    const medalSize = 70;
    // Igual que los pósters: el tamaño de cada medalla se calcula
    // siempre a 3 columnas y se centran las que haya, para que una
    // cuenta con solo 1-2 logros este año no salga desproporcionada.
    const MEDAL_REFERENCE_COLS = 3;
    const colW = gridW / MEDAL_REFERENCE_COLS;
    const rowW = achievementHighlights.length * colW;
    const rowX = gridX + (gridW - rowW) / 2;

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 22px ${font}`;
    ctx.fillText("TUS LOGROS DESTACADOS", W / 2, medalsTop - 18);

    const circleY = medalsTop + medalSize / 2;

    achievementHighlights.forEach((highlight, i) => {
      const cx = rowX + i * colW + colW / 2;
      const style = TIER_MEDAL_STYLE[highlight.level] ?? TIER_MEDAL_STYLE[1];

      const medalGradient = ctx.createLinearGradient(
        cx - medalSize / 2,
        circleY - medalSize / 2,
        cx + medalSize / 2,
        circleY + medalSize / 2
      );

      medalGradient.addColorStop(0, style.from);
      medalGradient.addColorStop(1, style.to);

      ctx.save();
      ctx.shadowColor = style.border;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(cx, circleY, medalSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = medalGradient;
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = 3;
      ctx.strokeStyle = style.border;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = style.glyph;
      ctx.font = `800 ${Math.round(medalSize * 0.44)}px ${font}`;
      ctx.fillText("★", cx, circleY + 2);
      ctx.textBaseline = "alphabetic";

      ctx.fillStyle = style.label;
      ctx.font = `800 19px ${font}`;
      ctx.fillText(
        highlight.tierName.toUpperCase(),
        cx,
        circleY + medalSize / 2 + 26
      );

      ctx.fillStyle = "#d4d4d8";
      ctx.font = `600 17px ${font}`;

      const [familyLine = highlight.familyName] = wrapLines(
        (text) => ctx.measureText(text).width,
        highlight.familyName,
        colW - 12,
        1
      );

      ctx.fillText(familyLine, cx, circleY + medalSize / 2 + 46);
    });

    medalsBottom = circleY + medalSize / 2 + 46 + 12;
  }

  // ---------- Personas destacadas (actor/director más repetidos) ----------
  let peopleBottom = medalsBottom;

  const personHighlights = (options.personHighlights ?? []).slice(0, 2);

  if (personHighlights.length > 0) {
    const peopleTop = medalsBottom + 54;
    const avatarSize = 108;
    const PEOPLE_REFERENCE_COLS = 2;
    const colW = gridW / PEOPLE_REFERENCE_COLS;
    const rowW = personHighlights.length * colW;
    const rowX = gridX + (gridW - rowW) / 2;
    const loadedPhotos = options.personPhotos ?? [];

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 22px ${font}`;
    // "Repetiste con ellos tampoco encaja, hazlo de la comunidad":
    // mismo motivo que "GÉNERO TOP"/"GÉNEROS FAVORITOS DE LA
    // COMUNIDAD" más arriba — esto es del Resumen de la comunidad, no
    // de una cuenta.
    ctx.fillText("REPETIDOS EN LA COMUNIDAD", W / 2, peopleTop - 18);

    const avatarCy = peopleTop + avatarSize / 2;

    personHighlights.forEach((person, i) => {
      const cx = rowX + i * colW + colW / 2;
      const photo = loadedPhotos[i];

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, avatarCy, avatarSize / 2, 0, Math.PI * 2);
      ctx.clip();

      if (photo && photo.width > 0 && photo.height > 0) {
        const scale = Math.max(
          avatarSize / photo.width,
          avatarSize / photo.height
        );

        ctx.drawImage(
          photo,
          cx - (photo.width * scale) / 2,
          avatarCy - (photo.height * scale) / 2,
          photo.width * scale,
          photo.height * scale
        );
      } else {
        const fallback = ctx.createLinearGradient(
          cx,
          avatarCy - avatarSize / 2,
          cx,
          avatarCy + avatarSize / 2
        );

        fallback.addColorStop(0, "#7c2d12");
        fallback.addColorStop(1, "#1c1917");
        ctx.fillStyle = fallback;
        ctx.fillRect(
          cx - avatarSize / 2,
          avatarCy - avatarSize / 2,
          avatarSize,
          avatarSize
        );
      }

      ctx.restore();

      ctx.strokeStyle = "rgba(251,191,36,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, avatarCy, avatarSize / 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 24px ${font}`;

      const [nameLine = person.name] = wrapLines(
        (text) => ctx.measureText(text).width,
        person.name,
        colW - 16,
        1
      );

      ctx.fillText(nameLine, cx, avatarCy + avatarSize / 2 + 34);

      ctx.fillStyle = "#fde68a";
      ctx.font = `700 19px ${font}`;
      ctx.fillText(person.label.toUpperCase(), cx, avatarCy + avatarSize / 2 + 58);
    });

    peopleBottom = avatarCy + avatarSize / 2 + 58 + 14;
  }

  // ---------- Lo más importante: títulos y género (la racha se
  // movió a la 2ª imagen, lib/wrappedShareImage2.ts, para no
  // repetirla en las dos) ----------
  const statsY = peopleBottom + 50;
  const statsGap = 14;
  const statsH = 140;

  const stats: [string, string, string][] = [
    ["TÍTULOS", String(options.totalWatched), "#ffffff"],
    [
      // "No pongas tu genero favorito eso es de la comunidad": esta
      // imagen es del Resumen de la comunidad, no del personal (que sí
      // usa "tu género" en WrappedScreen.tsx, correctamente, ahí sí es
      // suyo) — mismo rótulo que ya usaba la pantalla en vivo
      // (CommunityWrappedScreen.tsx, "género top"), no una copia del
      // personal.
      "GÉNERO TOP",
      options.topGenreName ?? "—",
      "#facc15",
    ],
  ];

  if (options.totalAccounts !== undefined) {
    stats.push(["CUENTAS", String(options.totalAccounts), "#86efac"]);
  }

  const statsCols = stats.length;
  const statsW = (gridW - statsGap * (statsCols - 1)) / statsCols;

  stats.forEach(([label, value, color], i) => {
    const x = gridX + i * (statsW + statsGap);

    glassCard(ctx, x, statsY, statsW, statsH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 20px ${font}`;
    ctx.fillText(label, x + statsW / 2, statsY + 42);

    ctx.fillStyle = color;
    ctx.font = `800 44px ${font}`;

    const [line = value] = wrapLines(
      (text) => ctx.measureText(text).width,
      value,
      statsW - 20,
      1
    );

    ctx.fillText(line, x + statsW / 2, statsY + 100);
  });

  // ---------- Segunda fila: horas de pantalla, logros y, si la hay,
  // compatibilidad de grupo (3 columnas en vez de 2) ----------
  const stats2Y = statsY + statsH + 24;
  const stats2H = 120;

  const stats2: [string, string, string][] = [
    [
      "HORAS DE PANTALLA (APROX)",
      options.approxHours ? `~${options.approxHours}h` : "—",
      "#93c5fd",
    ],
    [
      "LOGROS DESBLOQUEADOS",
      options.achievementsTotalUnlocked
        ? String(options.achievementsTotalUnlocked)
        : "—",
      "#fde68a",
    ],
  ];

  // 3ª columna solo si hay compatibilidad de grupo calculable (no
  // todas las cuentas tienen amigos, o amigos con suficientes
  // valoraciones en común) — si no, se queda en 2, como antes.
  if (options.groupCompatibilityPercent !== undefined) {
    stats2.push([
      "COMPATIBILIDAD GRUPO",
      `${options.groupCompatibilityPercent}%`,
      "#f472b6",
    ]);
  }

  (options.extraStats ?? []).forEach((extra) => {
    stats2.push([extra.label, extra.value, extra.color ?? "#fca5a5"]);
  });

  const stats2Cols = stats2.length;
  const stats2W = (gridW - statsGap * (stats2Cols - 1)) / stats2Cols;

  stats2.forEach(([label, value, color], i) => {
    const x = gridX + i * (stats2W + statsGap);

    glassCard(ctx, x, stats2Y, stats2W, stats2H);

    ctx.textAlign = "center";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `700 18px ${font}`;

    const labelLines = wrapLines(
      (text) => ctx.measureText(text).width,
      label,
      stats2W - 24,
      2
    );

    labelLines.forEach((labelLine, li) => {
      ctx.fillText(labelLine, x + stats2W / 2, stats2Y + 34 + li * 24);
    });

    ctx.fillStyle = color;
    ctx.font = `800 40px ${font}`;
    ctx.fillText(value, x + stats2W / 2, stats2Y + stats2H - 24);
  });

  // ---------- Comparativa con la comunidad ----------
  const communityLine =
    options.communityPercentile !== undefined &&
    options.communityTotalUsers !== undefined &&
    options.communityMine !== undefined
      ? yearCommunityLine(
          options.communityPercentile,
          options.communityTotalUsers,
          options.communityMine
        )
      : undefined;

  let afterStatsY = stats2Y + stats2H;

  if (communityLine) {
    const cardTop = afterStatsY + 36;
    const cardPadX = 44;

    ctx.font = `800 30px ${font}`;

    const lines = wrapLines(
      (text) => ctx.measureText(text).width,
      `📊 ${communityLine}.`,
      gridW - cardPadX * 2,
      2
    );

    const lineH = 40;
    const cardH = 44 + lines.length * lineH;

    roundedRect(ctx, gridX, cardTop, gridW, cardH, 26);

    const cardGradient = ctx.createLinearGradient(gridX, 0, gridX + gridW, 0);

    cardGradient.addColorStop(0, "rgba(251,191,36,0.18)");
    cardGradient.addColorStop(1, "rgba(251,146,60,0.14)");
    ctx.fillStyle = cardGradient;
    ctx.fill();
    ctx.strokeStyle = "rgba(252,211,77,0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fde68a";

    lines.forEach((line, i) => {
      ctx.fillText(line, W / 2, cardTop + 42 + i * lineH);
    });

    afterStatsY = cardTop + cardH;
  }

  // El agradecimiento festivo vive ahora en la 2ª imagen
  // (lib/wrappedShareImage2.ts), más grande y con aspecto navideño —
  // aquí se queda solo el pie, como antes de añadirlo.

  // ---------- Pie ----------
  const url = options.siteUrl.replace(/^https?:\/\//, "");

  ctx.font = `800 40px ${font}`;

  const pillW = ctx.measureText(url).width + 90;
  const pillX = W / 2 - pillW / 2;
  const footY = afterStatsY + 60;

  const pillGradient = ctx.createLinearGradient(pillX, 0, pillX + pillW, 0);

  pillGradient.addColorStop(0, "#b91c1c");
  pillGradient.addColorStop(1, "#ea580c");

  ctx.save();
  ctx.shadowColor = "rgba(239,68,68,0.5)";
  ctx.shadowBlur = 30;
  roundedRect(ctx, pillX, footY, pillW, 68, 34);
  ctx.fillStyle = pillGradient;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.fillText(url, W / 2, footY + 47);

  ctx.fillStyle = "#d4d4d8";
  ctx.font = `500 28px ${font}`;
  ctx.fillText("¿No sabes qué ver? Te recomiendo solo tres.", W / 2, footY + 100);

  // Borde inferior real del contenido (+ margen), para que
  // createWrappedShareImage sepa si el lienzo fijo de 1920 se queda
  // corto y hay que alargarlo.
  return footY + 100 + 40;
}

/** Crea la imagen de cierre del Resumen Anual y la devuelve lista para compartir o descargar. */
export async function createWrappedShareImage(
  options: WrappedShareOptions
): Promise<Blob> {
  const [posters, logo, backdrops, personPhotos] = await Promise.all([
    Promise.all(options.spotlightPosters.map((pick) => loadImage(pick.url))),
    loadImage("/Logo.png"),
    Promise.all(BACKDROP_FILES.map((file) => loadImage(file))),
    Promise.all(
      (options.personHighlights ?? []).map((person) =>
        person.photoUrl ? loadImage(person.photoUrl) : Promise.resolve(null)
      )
    ),
  ]);

  try {
    if (options.fontFamily) {
      await document.fonts.load(`800 40px ${options.fontFamily}`);
    }

    await document.fonts.ready;
  } catch {
    // Sin la tipografía de la web se usa una del sistema
  }

  const fullOptions = { ...options, posters, logo, backdrops, personPhotos };

  // Pasada de "medición": el cálculo de posiciones es siempre de
  // arriba a abajo y no depende del alto real del lienzo, así que
  // basta con dibujar una vez en un lienzo desechable (su contenido no
  // se usa para nada) para saber cuánto alto hace falta de verdad —
  // ver la nota en drawWrappedShareImage.
  const probeCanvas = document.createElement("canvas");

  probeCanvas.width = SHARE_WIDTH;
  probeCanvas.height = SHARE_HEIGHT;

  const probeCtx = probeCanvas.getContext("2d");

  if (!probeCtx) {
    throw new Error("Tu navegador no puede crear la imagen.");
  }

  const neededHeight = drawWrappedShareImage(probeCtx, fullOptions, SHARE_HEIGHT);
  const canvasHeight = Math.max(SHARE_HEIGHT, Math.ceil(neededHeight));

  const canvas = document.createElement("canvas");

  canvas.width = SHARE_WIDTH;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Tu navegador no puede crear la imagen.");
  }

  drawWrappedShareImage(ctx, fullOptions, canvasHeight);

  // Esta es la única imagen para compartir cuyo contenido puede no
  // caber en el formato Story estándar (ver el aviso de canvasHeight
  // más arriba): cuando eso pasa, `canvas` sale más alto que
  // SHARE_HEIGHT, y esa imagen "alta" no encaja exactamente como
  // Story en Instagram (la recorta o la deja con bandas). Para que
  // SIEMPRE salga a 1080×1920 exactos, si hubo que crecer, se reduce
  // todo el contenido ya dibujado de forma uniforme (mismo ancho que
  // alto, sin estirar ni deformar nada) hasta que quepa en 1920 de
  // alto, y se centra sobre el lienzo final con bandas verticales del
  // mismo color de fondo a los lados. Cuando no hizo falta crecer
  // (el caso normal), esto no cambia nada: se copia tal cual.
  const finalCanvas = document.createElement("canvas");

  finalCanvas.width = SHARE_WIDTH;
  finalCanvas.height = SHARE_HEIGHT;

  const finalCtx = finalCanvas.getContext("2d");

  if (!finalCtx) {
    throw new Error("Tu navegador no puede crear la imagen.");
  }

  if (canvasHeight <= SHARE_HEIGHT) {
    finalCtx.drawImage(canvas, 0, 0);
  } else {
    // Mismo tono que el degradado de drawBackdrop (lib/shareImage.ts)
    // para que las bandas laterales no se noten como un añadido.
    finalCtx.fillStyle = "#09090b";
    finalCtx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);

    const scale = SHARE_HEIGHT / canvasHeight;
    const scaledWidth = SHARE_WIDTH * scale;
    const offsetX = (SHARE_WIDTH - scaledWidth) / 2;

    finalCtx.drawImage(
      canvas,
      0,
      0,
      SHARE_WIDTH,
      canvasHeight,
      offsetX,
      0,
      scaledWidth,
      SHARE_HEIGHT
    );
  }

  return new Promise<Blob>((resolve, reject) => {
    finalCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("No se pudo crear la imagen."));
    }, "image/png");
  });
}
