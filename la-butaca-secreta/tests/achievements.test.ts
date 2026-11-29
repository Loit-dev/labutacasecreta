import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { computeAchievements, diffNewLevels, type AchievementWatchedRow } from "@/lib/achievements/compute";

function row(
  overrides: Partial<AchievementWatchedRow> & { tmdbId: number }
): AchievementWatchedRow {
  return {
    mediaType: "movie",
    genres: [],
    // Un día distinto por cada tmdbId por defecto (mes 1 + tmdbId
    // días), para que un test de "total visto" con muchas filas no
    // dispare también "volumen diario" sin querer.
    seenAt: new Date(2026, 0, 1 + overrides.tmdbId, 12).toISOString(),
    ...overrides,
  };
}

describe("computeAchievements", () => {
  test("total_visto sube de nivel según el nº de títulos vistos", () => {
    const watched = Array.from({ length: 25 }, (_, i) => row({ tmdbId: i }));

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    const totalVisto = state.general.find((p) => p.key === "total_visto");

    assert.equal(totalVisto?.level, 1);
    assert.equal(totalVisto?.value, 25);
    assert.equal(totalVisto?.nextThreshold, 100);
  });

  test("volumen_diario mira el día con más títulos, no el total", () => {
    const watched = [
      // Agrupadas cerca del mediodía UTC, separadas por más de los 20
      // min mínimos entre vistos, para que cuenten las 4 como
      // distintas y caigan en el mismo día local sea cual sea la zona
      // horaria de quien ejecute el test.
      row({ tmdbId: 1, seenAt: "2026-06-01T09:00:00.000Z" }),
      row({ tmdbId: 2, seenAt: "2026-06-01T11:00:00.000Z" }),
      row({ tmdbId: 3, seenAt: "2026-06-01T13:00:00.000Z" }),
      row({ tmdbId: 4, seenAt: "2026-06-01T15:00:00.000Z" }),
      row({ tmdbId: 5, seenAt: "2026-06-03T12:00:00.000Z" }),
    ];

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    const volumen = state.general.find((p) => p.key === "volumen_diario");

    assert.equal(volumen?.value, 4);
    assert.equal(volumen?.level, 1); // umbral Bronce = 4
  });

  test("volumen_diario no cuenta como vistos distintos los marcados de golpe (menos de 20 min entre sí)", () => {
    const watched = Array.from({ length: 10 }, (_, i) =>
      row({
        tmdbId: i,
        // Las 10 filas comparten el mismo día y están separadas solo
        // unos segundos entre sí — como al catalogar de golpe un
        // historial antiguo, no al verlas de verdad una tras otra.
        seenAt: new Date(Date.UTC(2026, 5, 1, 12, 0, i * 5)).toISOString(),
      })
    );

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    const volumen = state.general.find((p) => p.key === "volumen_diario");

    assert.equal(volumen?.value, 1);
    assert.equal(volumen?.level, 0); // no llega ni a Bronce (4)
  });

  test("racha cuenta días consecutivos hasta hoy", () => {
    const now = new Date("2026-06-10T18:00:00.000Z");
    const watched = [
      row({ tmdbId: 1, seenAt: "2026-06-08T10:00:00.000Z" }),
      row({ tmdbId: 2, seenAt: "2026-06-09T10:00:00.000Z" }),
      row({ tmdbId: 3, seenAt: "2026-06-10T10:00:00.000Z" }),
    ];

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(state.general.find((p) => p.key === "racha")?.value, 3);
  });

  test("nota_media solo cuenta filas con tmdbVoteAverage conocido y ≥1 punto por debajo", () => {
    const watched = [
      row({ tmdbId: 1, rating: 2, tmdbVoteAverage: 8 }), // 8/2=4, 2<=4-1 → cuenta
      row({ tmdbId: 2, rating: 4, tmdbVoteAverage: 8 }), // 4<=3? no → no cuenta
      row({ tmdbId: 3, rating: 1, tmdbVoteAverage: undefined }), // sin dato TMDb → no cuenta
    ];

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    assert.equal(state.general.find((p) => p.key === "nota_media")?.value, 1);
  });

  test("géneros vistos cuenta géneros distintos y cada familia de género sus propios títulos", () => {
    const watched = [
      row({ tmdbId: 1, genres: ["Terror"] }),
      row({ tmdbId: 2, genres: ["Terror", "Comedia"] }),
      row({ tmdbId: 3, genres: ["Comedia"] }),
    ];

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    assert.equal(state.general.find((p) => p.key === "generos_vistos")?.value, 2);

    const terror = state.genero.find((p) => p.key.includes("terror"));
    const comedia = state.genero.find((p) => p.key.includes("comedia"));

    assert.equal(terror?.value, 2);
    assert.equal(comedia?.value, 2);
  });

  test("\"Suspense\" (nombre antiguo de TMDb) cuenta como \"Thriller\", no como un género aparte", () => {
    const watched = [
      row({ tmdbId: 1, genres: ["Thriller"] }),
      row({ tmdbId: 2, genres: ["Suspense"] }),
      row({ tmdbId: 3, genres: ["Suspense", "Drama"] }),
    ];

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    // 2 géneros distintos (Thriller/Suspense es el mismo, + Drama), no 3.
    assert.equal(state.general.find((p) => p.key === "generos_vistos")?.value, 2);

    const thriller = state.genero.find((p) => p.key.includes("thriller"));
    assert.equal(thriller?.value, 3);
  });

  test("estacional Terrorífico exige género Terror DENTRO de la ventana de Halloween", () => {
    const now = new Date("2026-10-28T12:00:00.000Z");

    const conFuera = computeAchievements({
      watched: [row({ tmdbId: 1, genres: ["Terror"], seenAt: "2026-05-01T12:00:00.000Z" })],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(
      conFuera.seasonal.find((s) => s.key === "terrorifico")?.unlocked,
      false
    );

    const conDentro = computeAchievements({
      watched: [row({ tmdbId: 1, genres: ["Terror"], seenAt: "2026-10-30T12:00:00.000Z" })],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(
      conDentro.seasonal.find((s) => s.key === "terrorifico")?.unlocked,
      true
    );
    assert.equal(
      conDentro.seasonal.find((s) => s.key === "terrorifico")?.windowOpen,
      true
    );
  });

  test("Navideño exige un título conocido, no cualquier cosa vista en diciembre", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");

    const generico = computeAchievements({
      watched: [row({ tmdbId: 999999, seenAt: "2026-12-05T12:00:00.000Z" })],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(generico.seasonal.find((s) => s.key === "navideno")?.unlocked, false);

    const navideno = computeAchievements({
      watched: [row({ tmdbId: 5255, seenAt: "2026-12-05T12:00:00.000Z" })], // Love Actually
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(navideno.seasonal.find((s) => s.key === "navideno")?.unlocked, true);
  });

  test("Navideño también reconoce la lista oficial de Clásicos navideños, en unión con la corta de siempre", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");

    // Un tmdbId que NO está en la lista corta y cableada de
    // christmasTitles.ts, pero sí en christmasTmdbIds (simula un
    // título resuelto por /api/navidad, data/christmas/christmasMovies.ts).
    const soloEnListaOficial = computeAchievements({
      watched: [row({ tmdbId: 42424242, seenAt: "2026-12-05T12:00:00.000Z" })],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      christmasTmdbIds: new Set([42424242]),
      now,
    });

    assert.equal(
      soloEnListaOficial.seasonal.find((s) => s.key === "navideno")?.unlocked,
      true
    );

    // Sin pasar christmasTmdbIds (o sin que contenga ese id), sigue sin
    // desbloquear: la unión no inventa coincidencias.
    const sinListaOficial = computeAchievements({
      watched: [row({ tmdbId: 42424242, seenAt: "2026-12-05T12:00:00.000Z" })],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      now,
    });

    assert.equal(
      sinListaOficial.seasonal.find((s) => s.key === "navideno")?.unlocked,
      false
    );

    // Una serie (mediaType "tv") con ese mismo id NO cuenta por la
    // lista oficial (es solo de películas, igual que El Canon) —
    // aunque sí seguiría contando si estuviera en la lista corta.
    const serieNoCuenta = computeAchievements({
      watched: [
        row({
          tmdbId: 42424242,
          mediaType: "tv",
          seenAt: "2026-12-05T12:00:00.000Z",
        }),
      ],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      christmasTmdbIds: new Set([42424242]),
      now,
    });

    assert.equal(
      serieNoCuenta.seasonal.find((s) => s.key === "navideno")?.unlocked,
      false
    );
  });
});

describe("diffNewLevels", () => {
  test("solo devuelve los niveles por encima de lo ya guardado", () => {
    const watched = Array.from({ length: 300 }, (_, i) => row({ tmdbId: i }));

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    // total_visto con 300 vistos ya es nivel 3 (Veterano, umbral 250)
    const diffs = diffNewLevels(state, { total_visto: 1 });

    const totalVistoDiffs = diffs.filter((d) => d.key === "total_visto");

    assert.deepEqual(
      totalVistoDiffs.map((d) => d.level),
      [2, 3]
    );
  });

  test("nada nuevo si ya está guardado el nivel actual", () => {
    const watched = Array.from({ length: 25 }, (_, i) => row({ tmdbId: i }));

    const state = computeAchievements({
      watched,
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    const diffs = diffNewLevels(state, { total_visto: 1 });

    assert.equal(diffs.length, 0);
  });

  test("guardadas usa el tamaño actual de «Mi lista»", () => {
    const state = computeAchievements({
      watched: [],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      savedCount: 15,
    });

    const guardadas = state.general.find((p) => p.key === "guardadas");

    assert.equal(guardadas?.value, 15);
    assert.equal(guardadas?.level, 2);
    assert.equal(guardadas?.nextThreshold, 30);
  });

  test("no_me_apetece usa el nº de descartados actual", () => {
    const state = computeAchievements({
      watched: [],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      discardedCount: 42,
    });

    const noMeApetece = state.general.find((p) => p.key === "no_me_apetece");

    assert.equal(noMeApetece?.value, 42);
    assert.equal(noMeApetece?.level, 3);
    assert.equal(noMeApetece?.nextThreshold, 100);
  });

  test("canon_visto usa el recuento ya calculado (intersección con El Canon)", () => {
    const state = computeAchievements({
      watched: [],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
      canonCount: 60,
    });

    const canon = state.general.find((p) => p.key === "canon_visto");

    assert.equal(canon?.value, 60);
    assert.equal(canon?.level, 2);
    assert.equal(canon?.nextThreshold, 120);
  });

  test("guardadas y no_me_apetece en 0 si no se pasan (p. ej. sin sesión)", () => {
    const state = computeAchievements({
      watched: [],
      friendsCount: 0,
      compatibleFriendsCount: 0,
      listsCount: 0,
      recommendationsSentCount: 0,
      shareEventsCount: 0,
    });

    assert.equal(state.general.find((p) => p.key === "guardadas")?.value, 0);
    assert.equal(state.general.find((p) => p.key === "no_me_apetece")?.value, 0);
    assert.equal(state.general.find((p) => p.key === "canon_visto")?.value, 0);
  });
});
