import { useId, useRef, type ReactNode } from "react";
import { useModalFocus } from "./useModalFocus";

/**
 * The board dialog (`.scrimd` + `.dlg`) as a real modal: focus moves in, Tab stays inside, Esc
 * closes, and focus returns to where it was (W8 keyboard rules).
 */
export function Dialog({
  title,
  children,
  actions,
  onClose,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();

  useModalFocus(ref, onClose);

  return (
    <div className="scrimd fixed">
      <section ref={ref} className="dlg" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="acts">{actions}</div>
      </section>
    </div>
  );
}
