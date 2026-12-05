import { useId, useRef, useState } from "react";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const STEP = 1.5;

/** Only https images; plain http is allowed outside production for the local mock S3. */
export function safeImageUrl(url: string | null | undefined, production = process.env.NODE_ENV === "production"): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || (!production && u.protocol === "http:")) return u.toString();
  } catch {
    // Not a URL.
  }
  return null;
}

/**
 * Payment screenshot lightbox (W3 viewer-desktop; app ScreenshotViewerScreen.kt). The image is the
 * backend's short-lived signed link; it is never stored. Zoom 1×–5× with the buttons, +/- keys or
 * the wheel; scroll or drag to move around. If it can't load, Retry fetches a fresh link.
 */
export function ScreenshotLightbox({
  title,
  url,
  onClose,
  onRefresh,
}: {
  title: string;
  url: string;
  onClose: () => void;
  onRefresh: () => Promise<string | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [src, setSrc] = useState(() => safeImageUrl(url));
  const [failed, setFailed] = useState(src === null);
  const [retrying, setRetrying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ x: number; y: number } | null>(null);
  useModalFocus(ref, onClose, "first");

  const zoomBy = (factor: number) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * factor * 100) / 100)));

  async function retry() {
    setRetrying(true);
    const fresh = safeImageUrl(await onRefresh());
    setRetrying(false);
    if (fresh) {
      setSrc(fresh);
      setFailed(false);
    }
  }

  return (
    <div
      ref={ref}
      className="lightbox fixed"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "+" || e.key === "=") zoomBy(STEP);
        else if (e.key === "-") zoomBy(1 / STEP);
      }}
    >
      <div className="top">
        <button type="button" aria-label="Close" onClick={onClose}>
          <Ic name="close" />
        </button>
        <span id={titleId} className="lbtitle">
          {title}
        </span>
        <span style={{ flex: 1 }} />
        <button type="button" aria-label="Zoom out" disabled={failed || zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / STEP)}>
          <Ic name="zoom_out" />
        </button>
        <button type="button" aria-label="Zoom in" disabled={failed || zoom >= MAX_ZOOM} onClick={() => zoomBy(STEP)}>
          <Ic name="zoom_in" />
        </button>
      </div>
      <div
        ref={stage}
        className={`lbstage${zoom > 1 ? " zoomed" : ""}`}
        onWheel={(e) => {
          if (!e.ctrlKey && zoom === 1 && e.deltaY > 0) return;
          if (e.ctrlKey || zoom > 1 || e.deltaY < 0) zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
        }}
        onPointerDown={(e) => {
          if (zoom === 1) return;
          drag.current = { x: e.clientX, y: e.clientY };
          (e.target as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const s = stage.current;
          if (!drag.current || !s) return;
          s.scrollLeft -= e.clientX - drag.current.x;
          s.scrollTop -= e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {failed || !src ? (
          <div className="lberr" role="alert">
            <div className="t">Couldn&apos;t load this screenshot.</div>
            <div className="s">Check your connection and try again.</div>
            <button type="button" className="r" disabled={retrying} onClick={() => void retry()}>
              Retry
            </button>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- signed S3 link, not an optimisable asset
          <img
            src={src}
            alt={title}
            draggable={false}
            style={zoom > 1 ? { height: `${zoom * 100}%`, maxWidth: "none", maxHeight: "none" } : undefined}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <span className="sr" aria-live="polite">
        {zoom > 1 ? `${zoom.toFixed(1)}×` : ""}
      </span>
    </div>
  );
}
