import { useEffect, useId, useRef, useState } from "react";
import { baseScaleRect, clampPanRect, clampZoom, cropRect, type CropRect, type CropSquare, type Pan } from "@/lib/client/photo";
import { Ic } from "./Ic";
import { useMediaQuery } from "./useMediaQuery";
import { useModalFocus } from "./useModalFocus";

const WINDOW = 230; // CropCircle in PhotoCropSheet.kt

type Shape = "circle" | "square" | "banner";

/**
 * The crop window: a circle (profile), a rounded square (logos; claim-states G2: 260px square,
 * 28px corners) or a 16:9 banner (8px corners, as the banner sits on the league card).
 */
function windowPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, shape: Shape) {
  if (shape === "circle") ctx.arc(cx, cy, w / 2, 0, Math.PI * 2);
  else ctx.roundRect(cx - w / 2, cy - h / 2, w, h, shape === "square" ? (w * 28) / 260 : 8);
}

export type CropVariant = "profile" | "logo" | "leagueLogo" | "banner";

const TEXT: Record<CropVariant, { what: string; use: string; aria: string }> = {
  profile: { what: "Profile photo", use: "Use photo", aria: "Photo" },
  logo: { what: "Franchise logo", use: "Use logo", aria: "Logo" },
  leagueLogo: { what: "League logo", use: "Use logo", aria: "Logo" },
  banner: { what: "League banner", use: "Use banner", aria: "Banner" },
};

/**
 * Circle crop before a profile photo uploads; `variant="logo"` is the franchise logo's square crop
 * (W3 claim-states G2: full-screen preview on phones, the same dialog from 600px). League logo
 * and banner (W4): the app's PhotoCropSheet on phones (square, or a 16:9 window), the W4
 * crop-desktop dialog from 600px. Phone profile: the app's C3 sheet (PhotoCropSheet.kt).
 * From 600px: a dialog laid out like W4 crop-desktop, with a drop target (docs/WEB-W2.md).
 * Drag to move; wheel, pinch or the keyboard (arrows, +/-) to zoom. `onUse` gets the square
 * (square windows) and the rectangle (any window) of the picture inside the window.
 */
export function PhotoCrop({
  image,
  onBack,
  onChooseAnother,
  onDropFile,
  onUse,
  variant = "profile",
}: {
  variant?: CropVariant;
  image: ImageBitmap;
  onBack: () => void;
  onChooseAnother: () => void;
  onDropFile: (file: File) => void;
  onUse: (square: CropSquare, rect: CropRect) => void;
}) {
  const wide = useMediaQuery("(min-width: 600px)");
  const logo = variant === "logo";
  const banner = variant === "banner";
  const shape: Shape = banner ? "banner" : variant === "profile" ? "circle" : "square";
  const text = TEXT[variant];
  // Phone franchise logo draws the board's 260px square; banner 300×169 on phones and the
  // board's 560×315 in the dialog; everything else the 230px window.
  const winW = banner ? (wide ? 560 : 300) : logo && !wide ? 260 : WINDOW;
  const winH = banner ? Math.round((winW * 9) / 16) : winW;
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
  const rect = cropRect(pan, zoom, W, H, winW, winH);
  const square: CropSquare = { left: rect.left, top: rect.top, side: rect.width };

  function apply(nextPan: Pan, nextZoom: number) {
    const z = clampZoom(nextZoom);
    setZoom(z);
    setPan(clampPanRect(nextPan, z, W, H, winW, winH));
  }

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
    const s = baseScaleRect(W, H, winW, winH) * zoom;
    ctx.drawImage(image, w / 2 - (W * s) / 2 + pan.x, h / 2 - (H * s) / 2 + pan.y, W * s, H * s);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    windowPath(ctx, w / 2, h / 2, winW, winH, shape);
    ctx.fillStyle = wide ? "rgba(0,0,0,.55)" : logo ? "rgba(21,32,26,.82)" : "rgba(10,14,10,.62)";
    ctx.fill("evenodd");
    ctx.beginPath();
    windowPath(ctx, w / 2, h / 2, winW, winH, shape);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [image, pan, zoom, W, H, wide, logo, winW, winH, shape]);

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
      aria-label={`${text.aria} crop. Drag or use the arrow keys to move, plus and minus to zoom.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
    />
  );
  // The small "how it will look" row belongs to people's photos and franchise logos (W2/W3 boards).
  const previewRow = variant === "leagueLogo" || banner ? null : (
    <div className="croprev">
      <canvas ref={preview} className={logo ? "cropmini sq" : "cropmini"} aria-hidden="true" />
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
            <h2 id={titleId}>{banner ? "League banner" : "Preview"}</h2>
            <p>{banner ? "Drag to reposition · shown on the dashboard card and league page" : `${text.what} · drag or scroll to adjust`}</p>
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
            <button type="button" className="btn pri" style={{ width: "auto", padding: "0 18px" }} onClick={() => onUse(square, rect)}>
              {text.use}
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (logo) {
    return (
      <section ref={ref} className="logocrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="flowbar">
          <button type="button" className="backbtn" aria-label="Back" onClick={onBack}>
            <Ic name="arrow_back" />
          </button>
          <div>
            <h1 id={titleId}>Preview</h1>
            <div className="sub">Franchise logo · drag to reposition</div>
          </div>
        </div>
        <div className="logoframe">{canvas}</div>
        <div className="logoacts">
          <button type="button" className="btn out" onClick={onChooseAnother}>
            Choose another
          </button>
          <button type="button" className="btn pri" onClick={() => onUse(square, rect)}>
            Use logo
          </button>
        </div>
      </section>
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
            <p>{variant === "profile" ? "Profile photo · drag or pinch to adjust" : `${text.what} · drag to reposition`}</p>
          </div>
        </div>
        <div className="cropframe phonecrop">{canvas}</div>
        {previewRow}
        <div className="cropacts">
          <button type="button" className="btn out" onClick={onChooseAnother}>
            Choose another
          </button>
          <button type="button" className="btn pri" onClick={() => onUse(square, rect)}>
            {text.use}
          </button>
        </div>
      </section>
    </>
  );
}
