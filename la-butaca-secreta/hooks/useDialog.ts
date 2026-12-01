"use client";

import { useEffect, useRef } from "react";

import { cycleIndex } from "@/lib/share";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * Comportamiento accesible de una ventana modal:
 * - lleva el foco al primer elemento al abrirse,
 * - Tab y Shift+Tab se quedan dentro de la ventana,
 * - Escape la cierra,
 * - bloquea el scroll del fondo,
 * - al cerrarse devuelve el foco a lo que lo tenía antes.
 *
 * No hace falta que `onClose` sea estable: aquí se guarda en una ref
 * que se actualiza en cada render, así que el efecto de abajo solo se
 * ejecuta una vez al montar y una vez al desmontar — nunca en cada
 * tecla. Antes, al pasar un `onClose` recreado en cada render (lo
 * normal: `onCancel={() => setX(null)}`), el efecto se desmontaba y
 * volvía a montar en cada pulsación dentro de un <textarea> del
 * diálogo, devolviendo el foco al elemento anterior a mitad de
 * escritura — se notaba como si la ventana se cerrara sola al
 * escribir una reseña.
 */
export function useDialog<T extends HTMLElement>(
  onClose: () => void
) {
  const ref = useRef<T>(null);

  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previousFocus =
      document.activeElement as HTMLElement | null;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const focusables = (): HTMLElement[] => {
      const node = ref.current;

      if (!node) return [];

      return Array.from(
        node.querySelectorAll<HTMLElement>(FOCUSABLE)
      );
    };

    (focusables()[0] ?? ref.current)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const items = focusables();

      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const index = items.indexOf(
        document.activeElement as HTMLElement
      );

      const last = items.length - 1;

      // Solo hay que intervenir en los bordes (o si el foco se salió)
      if (
        index === -1 ||
        (event.shiftKey && index === 0) ||
        (!event.shiftKey && index === last)
      ) {
        event.preventDefault();

        items[
          cycleIndex(index, items.length, event.shiftKey)
        ]?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);

      document.body.style.overflow = previousOverflow;

      previousFocus?.focus();
    };
    // Deliberadamente sin `onClose` en las dependencias: se lee de
    // onCloseRef (ver arriba) para que este efecto monte una sola vez.
  }, []);

  return ref;
}
