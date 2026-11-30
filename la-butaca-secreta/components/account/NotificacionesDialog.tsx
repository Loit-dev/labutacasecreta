"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import Image from "next/image";

import { HeartIcon } from "@/components/icons/Icons";
import { useDialog } from "@/hooks/useDialog";
import PushToggle from "./PushToggle";
import {
  fetchNotifications,
  markNotificationsSeenOnServer,
  type NotificationItem,
} from "@/lib/supabase/notifications";
import { respondFriendRequest } from "@/lib/supabase/friends";
import { respondListInvite } from "@/lib/supabase/listInvites";
import { dismissRecommendation } from "@/lib/supabase/recommendations";
import { addToList } from "@/lib/watchlist";
import { markNotificationsSeenNow } from "@/lib/notificationsSeen";
import { useAchievementsContext } from "@/components/achievements/AchievementsProvider";
import { pickAchievementNudge, type AchievementNudge } from "@/lib/achievements/nudge";
import {
  canShowAchievementNudgeNow,
  markAchievementNudgeShownNow,
} from "@/lib/achievementNudgeSeen";

type Props = {
  userId: string;
  onClose: () => void;
};

export default function NotificacionesDialog({ userId, onClose }: Props) {
  const dialogRef = useDialog<HTMLDivElement>(onClose);
  const { state: achievementsState, notifyListAction } = useAchievementsContext();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [nudge, setNudge] = useState<AchievementNudge | null>(null);

  useEffect(() => {
    fetchNotifications(userId).then(setItems);
    markNotificationsSeenNow();
    markNotificationsSeenOnServer();
  }, [userId]);

  useEffect(() => {
    if (!achievementsState || !canShowAchievementNudgeNow()) return;

    const picked = pickAchievementNudge(achievementsState);

    if (picked) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNudge(picked);
      markAchievementNudgeShownNow();
    }
  }, [achievementsState]);

  function removeItem(predicate: (item: NotificationItem) => boolean) {
    setItems((prev) => (prev ? prev.filter((i) => !predicate(i)) : prev));
  }

  async function handleFriendRequest(id: string, accept: boolean) {
    const ok = await respondFriendRequest(id, accept);
    if (ok) removeItem((i) => i.kind === "friend_request" && i.id === id);
  }

  async function handleListInvite(id: string, accept: boolean) {
    const ok = await respondListInvite(id, accept);
    if (ok) removeItem((i) => i.kind === "list_invite" && i.id === id);
  }

  async function handleAddPending(item: Extract<NotificationItem, { kind: "recommendation" }>) {
    addToList({
      id: item.tmdbId,
      type: item.mediaType,
      title: item.title,
      poster: item.posterUrl ?? undefined,
      platforms: [],
    });
    notifyListAction(["guardadas"]);
    const ok = await dismissRecommendation(item.id);
    if (ok) removeItem((i) => i.kind === "recommendation" && i.id === item.id);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notificaciones-title"
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl sm:p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="notificaciones-title" className="text-lg font-bold text-white">
            Notificaciones
          </h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <PushToggle userId={userId} />

        {nudge && (
          <div className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] p-3">
            <p className="text-sm text-white">
              {nudge.type === "event" &&
                `Quedan ${nudge.daysLeft} ${nudge.daysLeft === 1 ? "día" : "días"} para conseguir "${nudge.name}".`}
              {nudge.type === "streak_risk" &&
                `Tu racha de ${nudge.days} días está en riesgo — valora algo hoy para no perderla.`}
              {nudge.type === "near" &&
                `Te falta ${nudge.missing} más para ${nudge.nextTierName} en ${nudge.name}.`}
            </p>
          </div>
        )}

        {items === null && (
          <p className="text-center text-sm text-zinc-400">Cargando…</p>
        )}

        {items !== null && items.length === 0 && !nudge && (
          <p
            role="status"
            className="rounded-2xl bg-black/40 px-4 py-10 text-center text-sm text-zinc-300"
          >
            Sin novedades por aquí. Las solicitudes, invitaciones,
            recomendaciones, «me gusta» y comentarios en tus listas
            aparecerán aquí.
          </p>
        )}

        <div className="flex flex-col gap-2 overflow-y-auto">
          {items?.map((item, index) => {
            if (item.kind === "friend_request") {
              return (
                <div
                  key={`fr-${item.id}`}
                  className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] p-3"
                >
                  <p className="text-sm text-white">
                    <span className="font-bold">
                      {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                    </span>{" "}
                    quiere ser tu amigo
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleFriendRequest(item.id, true)}
                      className="rounded-full bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-black"
                    >
                      Aceptar
                    </button>
                    <button
                      onClick={() => handleFriendRequest(item.id, false)}
                      className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-extrabold text-zinc-300"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            }

            if (item.kind === "list_invite") {
              return (
                <div
                  key={`li-${item.id}`}
                  className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.06] p-3"
                >
                  <p className="text-sm text-white">
                    <span className="font-bold">
                      {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                    </span>{" "}
                    te invita a editar{" "}
                    <span className="font-bold">
                      {item.listName ?? "una lista"}
                    </span>
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleListInvite(item.id, true)}
                      className="rounded-full bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-black"
                    >
                      Aceptar
                    </button>
                    <button
                      onClick={() => handleListInvite(item.id, false)}
                      className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-extrabold text-zinc-300"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            }

            if (item.kind === "recommendation") {
              return (
                <div
                  key={`rec-${item.id}`}
                  className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className="relative h-14 w-9 shrink-0 overflow-hidden rounded bg-zinc-800">
                    {item.posterUrl && (
                      <Image src={item.posterUrl} alt="" fill sizes="36px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white">
                      <span className="font-bold">
                        {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                      </span>{" "}
                      te recomienda{" "}
                      <span className="font-bold">{item.title}</span>
                    </p>
                    {item.message && (
                      <p className="mt-0.5 text-xs italic text-zinc-400">
                        &quot;{item.message}&quot;
                      </p>
                    )}
                    <button
                      onClick={() => handleAddPending(item)}
                      className="mt-2 rounded-full border border-amber-300 px-3 py-1.5 text-xs font-extrabold text-amber-300"
                    >
                      + Añadir a pendientes
                    </button>
                  </div>
                </div>
              );
            }

            if (item.kind === "list_like") {
              return (
                <a
                  key={`like-${item.listId}-${item.createdAt}-${index}`}
                  href={`/lista/${item.listId}`}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                    <HeartIcon size={20} filled />
                  </div>
                  <p className="text-sm text-white">
                    <span className="font-bold">
                      {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                    </span>{" "}
                    le ha dado me gusta a tu lista{" "}
                    <span className="font-bold">«{item.listName}»</span>
                  </p>
                </a>
              );
            }

            if (item.kind === "list_comment") {
              return (
                <a
                  key={`com-${item.id}`}
                  href={`/lista/${item.listId}#comentarios`}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-amber-300">
                    <CommentIcon />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white">
                      <span className="font-bold">
                        {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                      </span>{" "}
                      ha comentado en tu lista{" "}
                      <span className="font-bold">«{item.listName}»</span>
                    </p>
                    <p className="mt-0.5 line-clamp-3 break-words text-xs italic text-zinc-400">
                      «{item.body}»
                    </p>
                  </div>
                </a>
              );
            }

            // new_follower: solo informativa.
            return (
              <div
                key={`fol-${item.createdAt}-${index}`}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-amber-400 text-xs font-extrabold text-black">
                  {(item.from?.username ?? "??").slice(0, 2).toUpperCase()}
                </div>
                <p className="text-sm text-white">
                  <span className="font-bold">
                    {item.from?.displayName ?? item.from?.username ?? "Alguien"}
                  </span>{" "}
                  te sigue ahora
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}

function CommentIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 5.5h15a1 1 0 011 1v9a1 1 0 01-1 1H10l-4.5 3.5V16.5h-1a1 1 0 01-1-1v-9a1 1 0 011-1z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
