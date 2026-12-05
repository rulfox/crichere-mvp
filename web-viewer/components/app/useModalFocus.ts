import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex='-1'])";

/**
 * Modal keyboard rules (W8): focus moves in, Tab stays inside, Esc closes, focus returns to where
 * it was. `initial` picks the first focus: the last focusable (dialog actions), the first one, or
 * an element matching a selector (a search field).
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, onClose: () => void, initial: "last" | "first" | string = "last") {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () => Array.from(node?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const start =
      initial === "last" ? focusables().at(-1) : initial === "first" ? focusables()[0] : node?.querySelector<HTMLElement>(initial);
    (start ?? node)?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
    // Runs once per open; `initial` is fixed for a modal's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}
