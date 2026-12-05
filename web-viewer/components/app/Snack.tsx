import { useCallback, useEffect, useRef, useState } from "react";

export type SnackOptions = {
  /** Bold action at the end (`.snack b`), e.g. Undo, Retry. */
  action?: { label: string; run: () => void };
  /** Stays until acted on or replaced (app: SnackbarDuration.Indefinite). */
  sticky?: boolean;
  ms?: number;
};

type Shown = { id: number; message: string } & SnackOptions;

/**
 * The board snackbar (`.snack`, W3 dialog-states "Watch link copied"): one at a time, fixed above
 * the bottom edge, announced politely. Durations follow the app (3 s copy, 4 s results, 6 s undo).
 */
export function useSnack() {
  const [shown, setShown] = useState<Shown | null>(null);
  const seq = useRef(0);

  const show = useCallback((message: string, options: SnackOptions = {}) => {
    seq.current += 1;
    setShown({ id: seq.current, message, ...options });
  }, []);
  const hide = useCallback(() => setShown(null), []);

  useEffect(() => {
    if (!shown || shown.sticky) return;
    const timer = window.setTimeout(() => setShown((s) => (s?.id === shown.id ? null : s)), shown.ms ?? 4000);
    return () => window.clearTimeout(timer);
  }, [shown]);

  const node = (
    <div className="snackhost" role="status" aria-live="polite">
      {shown && (
        <div className="snack" key={shown.id}>
          <span>{shown.message}</span>
          {shown.action && (
            <b>
              <button
                type="button"
                onClick={() => {
                  shown.action!.run();
                  setShown(null);
                }}
              >
                {shown.action.label}
              </button>
            </b>
          )}
        </div>
      )}
    </div>
  );

  return { snack: node, show, hide };
}
