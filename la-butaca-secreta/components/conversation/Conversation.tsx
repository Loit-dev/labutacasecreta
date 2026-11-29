"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import ChristmasLights from "@/components/layout/ChristmasLights";
import GroupQuiz from "@/components/group/GroupQuiz";
import TopBar from "@/components/layout/TopBar";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import ListsFeed from "@/components/lists/ListsFeed";
import PosterWall from "@/components/layout/PosterWall";
import CalendarView, {
  type MonthData,
} from "@/components/calendar/CalendarView";
import SearchBox from "@/components/search/SearchBox";
import { track } from "@/lib/analytics";
import {
  ALL_PLATFORM_KEYS,
  readPlatforms,
  savePlatforms,
  serializePlatforms,
  type PlatformKey,
} from "@/lib/platforms";

import Header from "./Header";
import ModeSelect, { type Mode } from "./ModeSelect";
import SoloChat from "./SoloChat";
import WrappedTicket from "./WrappedTicket";
import {
  CalendarIcon,
  ListsIcon,
  RecommenderIcon,
  SearchIcon,
} from "./TabIcons";

const TABS = [
  ["recommender", RecommenderIcon, "Recomendador"],
  ["calendar", CalendarIcon, "Calendario"],
  ["search", SearchIcon, "Buscar"],
  ["lists", ListsIcon, "Listas"],
] as const;

type TabId = (typeof TABS)[number][0];

// Valor de ?tab= de cada pestaña (el Recomendador es la portada sin más).
const TAB_PARAMS: Record<TabId, string | null> = {
  recommender: null,
  calendar: "calendario",
  search: "buscar",
  lists: "listas",
};

type Props = {
  // Calendario de hoy, ya traído en el servidor (ver app/page.tsx) para
  // que la pestaña Calendario no dependa de una petición desde el
  // navegador al abrirla por primera vez.
  initialCalendar?: { month: string; data: MonthData };
};

export default function Conversation({ initialCalendar }: Props) {
  const [mode, setMode] = useState<Mode | null>(null);

  // Pestañas: el Recomendador no se desmonta al ir al Calendario, así
  // que al volver todo sigue como estaba
  const [tab, setTab] = useState<TabId>("recommender");

  const [calendarOpened, setCalendarOpened] = useState(false);
  const [listsOpened, setListsOpened] = useState(false);

  // Para el foco con teclado (flechas/Home/End) entre pestañas
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [platforms, setPlatforms] = useState<PlatformKey[]>([
    ...ALL_PLATFORM_KEYS,
  ]);

  // Las plataformas elegidas se recuerdan entre visitas
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlatforms(readPlatforms());
  }, []);

  // Enlaces como /?tab=calendario (p. ej. desde la página 404) abren
  // directamente la pestaña del calendario
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("tab");

    if (param === "calendario") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab("calendar");
      setCalendarOpened(true);
    } else if (param === "buscar") {
      setTab("search");
    } else if (param === "listas") {
      setTab("lists");
      setListsOpened(true);
    }
  }, []);

  function changePlatforms(next: PlatformKey[]) {
    setPlatforms(next);
    savePlatforms(next);
  }

  const platformsValue = serializePlatforms(platforms);

  function chooseMode(next: Mode) {
    track("mode_selected", { mode: next });
    setMode(next);
  }

  // Deslizar el dedo a los lados cambia de pestaña (como en Mi cuenta)
  const swipe = useSwipeTabs((direction) => {
    const index = TABS.findIndex(([id]) => id === tab);
    const next = TABS[index + direction];

    if (next) selectTab(next[0]);
  });

  function selectTab(id: TabId) {
    if (id === "calendar") {
      track("calendar_open");
      setCalendarOpened(true);
    }

    if (id === "search") {
      track("search_open");
    }

    if (id === "lists") {
      track("lists_open");
      setListsOpened(true);
    }

    // La pestaña queda en la dirección (sin añadir entradas al
    // historial): al volver con "atrás" desde una lista (/lista/[id])
    // se abre otra vez Listas en vez del Recomendador.
    const url = new URL(window.location.href);
    const param = TAB_PARAMS[id];

    if (param) url.searchParams.set("tab", param);
    else url.searchParams.delete("tab");

    window.history.replaceState(window.history.state, "", url);

    setTab(id);
  }

  // Patrón ARIA de pestañas: flechas para moverse, Home/End para ir
  // a la primera/última, y activación automática al mover el foco.
  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();

    selectTab(TABS[nextIndex][0]);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <>
      <PosterWall posters />

      <TopBar />

      <main
        id="contenido"
        className="relative flex justify-center px-4 pb-4 pt-6 md:px-6 md:pb-4 md:pt-10"
      >
        {/* Envoltorio sin overflow-hidden (a diferencia del <section> de
            abajo) para que la guirnalda pueda asomar colgando por
            encima del borde de la caja sin que se recorte. */}
        <div className="relative w-full max-w-4xl">
          {/* "Puedes en la caja marcada poner una decoracion las
              tipicas luces navideñas": colgada del borde superior de
              esta caja, ver components/layout/ChristmasLights.tsx. */}
          <ChristmasLights />

          <section
            {...swipe}
            className="
              relative
              z-30
              w-full
              overflow-hidden

              rounded-3xl

              border
              border-white/20

              bg-black/5
              md:bg-black/15
              lg:bg-black/30

              shadow-2xl

              backdrop-blur-sm
              md:backdrop-blur-xl
              lg:backdrop-blur-2xl
            "
          >
          <div
            role="tablist"
            aria-label="Secciones"
            className="flex items-stretch border-b border-dashed border-amber-200/20"
          >
            {TABS.map(([id, Icon, label], index) => {
              const active = tab === id;

              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  role="tab"
                  id={`tab-${id}`}
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls={`panel-${id}`}
                  onClick={() => selectTab(id)}
                  onKeyDown={(event) =>
                    handleTabKeyDown(event, index)
                  }
                  className={`marquee-font flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-b-[3px] px-1 pb-2.5 pt-3.5 text-center text-xs leading-tight transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white sm:px-2 sm:text-base ${
                    active
                      ? "border-amber-300 bg-white/10 text-white"
                      : "border-transparent bg-black/30 text-zinc-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id="panel-recommender"
            aria-labelledby="tab-recommender"
            hidden={tab !== "recommender"}
          >
            <div className="relative border-b border-white/10 px-5 pt-5 pb-5 md:px-8 md:pt-8 md:pb-8">
              <WrappedTicket />

              <Header />
            </div>

            {mode === null && (
              <div className="px-5 py-4 md:px-8 md:py-6">
                <ModeSelect
                  onSelect={chooseMode}
                  platforms={platforms}
                  onPlatformsChange={changePlatforms}
                />
              </div>
            )}

            {mode === "solo" && (
              <SoloChat platforms={platformsValue} />
            )}

            {mode === "group" && (
              <div className="px-5 py-4 md:px-8 md:py-6">
                <GroupQuiz platforms={platformsValue} />
              </div>
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-calendar"
            aria-labelledby="tab-calendar"
            hidden={tab !== "calendar"}
            className="px-5 py-5 md:px-8"
          >
            {calendarOpened && (
              <CalendarView
                platforms={platforms}
                initialMonth={initialCalendar?.month}
                initialData={initialCalendar?.data}
              />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-search"
            aria-labelledby="tab-search"
            hidden={tab !== "search"}
            className="px-5 py-5 md:px-8"
          >
            <p className="text-sm text-zinc-400">
              Escribe un título: te digo dónde verla, la sinopsis, la
              nota y el reparto.
            </p>

            <div className="mt-4">
              <SearchBox />
            </div>
          </div>

          <div
            role="tabpanel"
            id="panel-lists"
            aria-labelledby="tab-lists"
            hidden={tab !== "lists"}
            className="px-5 py-5 md:px-8 md:py-6"
          >
            {listsOpened && <ListsFeed />}
          </div>
          </section>
        </div>
      </main>
    </>
  );
}