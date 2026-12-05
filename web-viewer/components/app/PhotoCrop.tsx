import { useCallback, useEffect, useId, useRef, useState } from "react";
import { clampPan, clampZoom, cropSquare, baseScale, type CropSquare, type Pan } from "@/lib/client/photo";
import { Ic } from "./Ic";
import { useMediaQuery } from "./useMediaQuery";
import { useModalFocus } from "./useModalFocus";

const WINDOW = 230; // CropCircle in PhotoCropSheet.kt

/**
 * Circle crop before a profile photo uploads. Phone: the app's C3 sheet (PhotoCropSheet.kt).
 * From 600px: a dialog laid out like W4 crop-desktop, with a drop target (docs/WEB-W2.md).
 * Drag to move; wheel, pinch or the keyboard (arrows, +/-) to zoom.
 */
export function PhotoCrop({
  image,
  onBack,
  onChooseAnother,
  onDropFile,
  onUse,
}: {
  image: ImageBitmap;
  onBack: () => void;
  onChooseAnother: () => void;
  onDropFile: (file: File) => void;
  onUse: (square: CropSquare) => void;
}) {
  const wide = useMediaQuery("(min-width: 600px)");
  const ref = useRef<HTMLElement>(null);
  const frame = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const titleId = useId();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  useModalFocus(ref, onBack, "last");

  const W = image.width;
  const H = image.height;
  const square = cropSquare(pan, zoom, W, H, WINDOW);

  const apply = useCallback(
    (nextPan: Pan, nextZoom: number) => {
      const z = clampZoom(nextZoom);
      setZoom(z);
      setPan(clampPan(nextPan, z, W, H, WINDOW));
    },
    [W, H],
  );

  // Draw the frame: picture, dimmed outside the circle, white ring (PhotoCropSheet.kt Canvas).
  useEffect(() => {
    const c = frame.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const s = baseScale(W, H, WINDOW) * zoom;
    ctx.drawImage(image, w / 2 - (W * s) / 2 + pan.x, h / 2 - (H * s) / 2 + pan.y, W * s, H * s);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(w / 2, h / 2, WINDOW / 2, 0, Math.PI * 2, true);
    ctx.fillStyle = wide ? "rgba(0,0,0,.55)" : "rgba(10,14,10,.62)";
    ctx.fill("evenodd");
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, WINDOW / 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [image, pan, zoom, W, H, wide]);

  // The small preview: how it will look on rosters and the auction screen.
  useEffect(() => {
    const c = preview.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = 40 * dpr;
    c.height = 40 * dpr;
    c.getContext("2d")?.drawImage(image, square.left, square.top, square.side, square.side, 0, 0, c.width, c.height);
  }, [image, square.left, square.top, square.side]);

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function onPointerMove(e: React.PointerEvent) {
    const map = pointers.current;
    const prev = map.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    if (map.size === 1) {
      apply({ x: pan.x + next.x - prev.x, y: pan.y + next.y - prev.y }, zoom);
    } else if (map.size === 2) {
      const other = [...map.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(next.x - other.x, next.y - other.y);
        if (before > 0) apply(pan, zoom * (after / before));
      }
    }
    map.set(e.pointerId, next);
  }
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
  }
  function onWheel(e: React.WheelEvent) {
    apply(pan, zoom * Math.exp(-e.deltaY / 500));
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const step = 12;
    const moves: Record<string, Pan> = {
      ArrowLeft: { x: pan.x + step, y: pan.y },
      ArrowRight: { x: pan.x - step, y: pan.y },
      ArrowUp: { x: pan.x, y: pan.y + step },
      ArrowDown: { x: pan.x, y: pan.y - step },
    };
    if (moves[e.key]) apply(moves[e.key], zoom);
    else if (e.key === "+" || e.key === "=") apply(pan, zoom * 1.15);
    else if (e.key === "-") apply(pan, zoom / 1.15);
    else return;
    e.preventDefault();
  }

  const canvas = (
    <canvas
      ref={frame}
      className="cropcanvas"
      tabIndex={0}
      role="img"
      aria-label="Photo crop. Drag or use the arrow keys to move, plus and minus to zoom."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
    />
  );
  const previewRow = (
    <div className="croprev">
      <canvas ref={preview} className="cropmini" aria-hidden="true" />
      <span>How it will look on rosters and the auction screen</span>
    </div>
  );

  if (wide) {
    return (
      <div
        className="scrimd fixed"
        style={{ zIndex: 8 }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) onDropFile(file);
        }}
      >
        <section ref={ref} className="dlg cropdlg" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <div className="crophd">
            <h2 id={titleId}>Preview</h2>
            <p>Profile photo · drag or scroll to adjust</p>
          </div>
          <div className="cropframe" style={{ height: 340 }}>
            {canvas}
          </div>
          <div className="cropfoot">
            {previewRow}
            <span className="disc grow">Or drop another image here · JPEG, PNG or WebP, up to 5 MB</span>
            <button type="button" className="btn out" style={{ width: "auto", padding: "0 18px" }} onClick={onChooseAnother}>
              Choose another
            </button>
            <button type="button" className="btn pri" style={{ width: "auto", padding: "0 18px" }} onClick={() => onUse(square)}>
              Use photo
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <>
      <div className="scrimd fixed cropscrim" onClick={onBack} />
      <section ref={ref} className="sheetb fixed cropsheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="handle" />
        <div className="crophead">
          <button type="button" className="back" aria-label="Back" onClick={onBack}>
            <Ic name="arrow_back" />
          </button>
          <div>
            <h2 id={titleId}>Preview</h2>
            <p>Profile photo · drag or pinch to adjust</p>
          </div>
        </div>
        <div className="cropframe phonecrop">{canvas}</div>
        {previewRow}
        <div className="cropacts">
          <button type="button" className="btn out" onClick={onChooseAnother}>
            Choose another
          </button>
          <button type="button" className="btn pri" onClick={() => onUse(square)}>
            Use photo
          </button>
        </div>
      </section>
    </>
  );
}
