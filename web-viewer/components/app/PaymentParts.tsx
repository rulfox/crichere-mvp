/* eslint-disable @next/next/no-img-element -- local blob previews of the picked screenshot */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { PhotoUploadInfo } from "@/lib/client/app-api";
import type { Result } from "@/lib/client/web-api";
import { decodePhoto, encodeWhole, jpegName, pickProblem, uploadCaption, uploadToS3 } from "@/lib/client/photo";
import { upiLink } from "@/lib/league-detail";
import { rupees } from "@/lib/league-ui";
import { qrPath } from "@/lib/qr";
import { Ic } from "./Ic";
import { useMediaQuery } from "./useMediaQuery";
import { useModalFocus } from "./useModalFocus";

/* ---- Pay to (JoinLeagueScreen.kt PayToCard; join-phone, join-desktop, join-states F9) ---- */

/**
 * Fee card body. Phones: "Pay to" box, "Pay via UPI" (opens the UPI app) and copy. From 1024px a
 * laptop has no UPI app, so the link is shown as a QR code to scan, plus Copy UPI ID (D21).
 * No UPI ID: the organizer-hasn't-added-one notice.
 */
export function PayTo({
  upiId,
  fee,
  leagueName,
  kind,
  onCopied,
}: {
  upiId: string | null;
  fee: number;
  leagueName: string;
  kind: "Player" | "Franchise";
  onCopied: (ok: boolean) => void;
}) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const link = upiId ? upiLink(upiId, leagueName, fee, kind) : null;
  const qr = useMemo(() => (link && desktop ? qrPath(link) : null), [link, desktop]);

  async function copy() {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      onCopied(true);
    } catch {
      onCopied(false);
    }
  }

  if (!upiId || !link) {
    return (
      <div className="notice warn" style={{ marginTop: 10, borderRadius: 12, padding: 12 }}>
        <Ic name="info" />
        <div>
          <div className="nt" style={{ fontSize: 12.5 }}>The organizer hasn&apos;t added a UPI ID yet.</div>
          <div className="nb" style={{ fontSize: 12 }}>Pay them directly, then attach the payment screenshot.</div>
        </div>
      </div>
    );
  }

  const box = (
    <div className="payto" style={qr ? { marginTop: 0 } : undefined}>
      <div>
        <div className="l">Pay to</div>
        <div className="u">{upiId}</div>
      </div>
      <span className="a">{rupees(fee)}</span>
    </div>
  );

  if (qr) {
    return (
      <div style={{ marginTop: 12, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <div className="qr qrsvg" role="img" aria-label={`UPI QR code for ${upiId}`} data-upi-link={link}>
          <svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" aria-hidden="true">
            <path d={qr.d} />
          </svg>
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          {box}
          <p className="disc" style={{ margin: "10px 0 0" }}>
            Scan with any UPI app on your phone, or copy the UPI ID.
          </p>
          <button
            type="button"
            className="btn out copyupi"
            onClick={() => void copy()}
          >
            <Ic name="content_copy" className="s18" />
            Copy UPI ID
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {box}
      <div className="payrow">
        <a className="pl p" href={link} style={{ flex: 1 }}>
          <Ic name="open_in_new" />
          Pay via UPI
        </a>
        <button type="button" className="copyc" aria-label="Copy UPI ID" onClick={() => void copy()}>
          <Ic name="content_copy" />
        </button>
      </div>
    </>
  );
}

/* ---- Payment proof (PaymentProof.kt) ---- */

export type Proof =
  | { status: "empty" }
  | { status: "uploading"; preview: string; caption: string; progress: number }
  | { status: "failed"; preview: string; caption: string }
  | { status: "attached"; preview: string; caption: string; url: string };

type Upload = { blob: Blob; name: string; preview: string };

/**
 * Screenshot upload: pick → check sheet → re-encode (JPEG 90, ≤2048 px, no EXIF) → presigned POST
 * for the caller's own key → the S3 URL the join/claim body sends. Retry re-sends the same bytes.
 */
export function useProofUpload(getTarget: () => Promise<Result<PhotoUploadInfo>>) {
  const [proof, setProof] = useState<Proof>({ status: "empty" });
  const [checking, setChecking] = useState<{ file: File; preview: string } | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const last = useRef<Upload | null>(null);
  const abort = useRef<AbortController | null>(null);
  const previews = useRef<string[]>([]);

  useEffect(
    () => () => {
      abort.current?.abort();
      previews.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  const preview = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    previews.current.push(url);
    return url;
  };

  /** A file was chosen or dropped: refuse what isn't an image, else open the check sheet. */
  const pick = useCallback((file: File) => {
    if (pickProblem(file)) {
      setPickError("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    setPickError(null);
    setChecking({ file, preview: preview(file) });
  }, []);

  const send = useCallback(
    async (u: Upload) => {
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      const caption = uploadCaption(u.name, u.blob.size);
      setProof({ status: "uploading", preview: u.preview, caption, progress: 0 });
      const target = await getTarget();
      if (controller.signal.aborted) return;
      if (!target.ok) {
        setProof({ status: "failed", preview: u.preview, caption });
        return;
      }
      try {
        const url = await uploadToS3(
          target.data,
          u.blob,
          (f) => setProof((p) => (p.status === "uploading" ? { ...p, progress: f } : p)),
          controller.signal,
          u.name,
        );
        if (!controller.signal.aborted) setProof({ status: "attached", preview: u.preview, caption, url });
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return;
        setProof({ status: "failed", preview: u.preview, caption });
      }
    },
    [getTarget],
  );

  /** "Use this" on the check sheet. */
  const use = useCallback(async () => {
    if (!checking) return;
    const { file } = checking;
    setChecking(null);
    try {
      const image = await decodePhoto(file);
      const blob = await encodeWhole(image);
      image.close();
      const u = { blob, name: jpegName(file.name), preview: preview(blob) };
      last.current = u;
      await send(u);
    } catch {
      setPickError("Choose a JPEG, PNG or WebP image up to 5 MB.");
    }
  }, [checking, send]);

  const retry = useCallback(() => last.current && void send(last.current), [send]);
  const remove = useCallback(() => {
    abort.current?.abort();
    last.current = null;
    setProof({ status: "empty" });
  }, []);

  return {
    proof,
    url: proof.status === "attached" ? proof.url : null,
    busy: proof.status === "uploading",
    checking,
    pickError,
    pick,
    use,
    cancelCheck: () => setChecking(null),
    retry,
    remove,
  };
}

/** Hidden file input + the visible control that opens it. */
export function useFilePicker(onFile: (file: File) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) onFile(file);
      }}
    />
  );
  return { input, open: () => ref.current?.click() };
}

/** "Payment screenshot" card: drop zone, then the attached / failed / uploading row. */
export function ProofCard({ upload, disabled = false }: { upload: ReturnType<typeof useProofUpload>; disabled?: boolean }) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [over, setOver] = useState(false);
  const picker = useFilePicker(upload.pick);
  const { proof } = upload;

  return (
    <div className="fcard" style={proof.status === "failed" ? { borderColor: "#f0c7c0" } : undefined}>
      <div className="h">Payment screenshot</div>
      {picker.input}
      {proof.status === "empty" ? (
        <button
          type="button"
          className={`drop${over ? " over" : ""}`}
          style={{ width: "100%" }}
          disabled={disabled}
          onClick={picker.open}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const file = e.dataTransfer.files[0];
            if (file) upload.pick(file);
          }}
        >
          <Ic name="add_photo_alternate" />
          <span className="t">{desktop ? "Choose screenshot or drop it here" : "Choose screenshot"}</span>
          <span className="s">Amount, UPI ID and reference no. should be visible</span>
        </button>
      ) : (
        <div className="thumbrow">
          <span className="thumb">
            {proof.preview && <img src={proof.preview} alt="" />}
            {proof.status === "uploading" && (
              <span className="pct2">
                <span>{Math.round(proof.progress * 100)}%</span>
              </span>
            )}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            {proof.status === "attached" && (
              <>
                <div className="proofok">
                  <Ic name="check_circle_fill" className="f" />
                  Attached
                </div>
                <div className="proofacts">
                  <button type="button" style={{ color: "var(--primary)" }} disabled={disabled} onClick={picker.open}>
                    Replace
                  </button>
                  <button type="button" style={{ color: "var(--muted)" }} disabled={disabled} onClick={upload.remove}>
                    Remove
                  </button>
                </div>
              </>
            )}
            {proof.status === "failed" && (
              <>
                <div className="prooferr">Upload failed</div>
                <div className="disc">Check your connection.</div>
                <div className="proofacts">
                  <button type="button" style={{ color: "var(--primary)" }} onClick={upload.retry}>
                    Retry
                  </button>
                  <button type="button" style={{ color: "var(--muted)" }} onClick={upload.remove}>
                    Remove
                  </button>
                </div>
              </>
            )}
            {proof.status === "uploading" && (
              <>
                <div className="proofing">Uploading…</div>
                <div className="upbar" role="progressbar" aria-label="Upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(proof.progress * 100)}>
                  <i style={{ width: `${Math.round(proof.progress * 100)}%` }} />
                </div>
                <div className="upcap">{proof.caption}</div>
                <div className="proofacts">
                  <button type="button" style={{ color: "var(--muted)" }} onClick={upload.remove}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {upload.pickError && (
        <p className="lderr" role="alert" style={{ marginTop: 8 }}>
          {upload.pickError}
        </p>
      )}
    </div>
  );
}

/**
 * Check sheet after picking (join-states F3, F4): the screenshot as the organizer will see it and a
 * tick for each thing it must show; "Use this" only when everything is ticked.
 */
export function ProofCheck({
  preview,
  fee,
  upiId,
  onBack,
  onChooseAnother,
  onUse,
}: {
  preview: string;
  fee: number | null;
  upiId: string | null;
  onBack: () => void;
  onChooseAnother: () => void;
  onUse: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const items = [fee ? "Amount" : null, upiId ? "UPI ID" : null, "Reference / UTR no."].filter((x): x is string => x !== null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  useModalFocus(ref, onBack, "first");
  const all = items.every((i) => ticked.has(i));

  return (
    <section ref={ref} className="proofcheck" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="flowbar">
        <button type="button" className="backbtn" aria-label="Back" onClick={onBack}>
          <Ic name="arrow_back" />
        </button>
        <div>
          <h1 id={titleId}>Preview</h1>
          <div className="sub">Payment screenshot · sent to the organizer as-is</div>
        </div>
      </div>
      <div className="pcimg">
        <img src={preview} alt="Payment screenshot" />
      </div>
      <div className="pcsheet">
        <div className="pct">Tick what you can see in the screenshot</div>
        {items.map((item) => {
          const on = ticked.has(item);
          return (
            <label className="terms" style={{ minHeight: 40 }} key={item}>
              <input
                type="checkbox"
                className="sr"
                checked={on}
                onChange={() =>
                  setTicked((t) => {
                    const next = new Set(t);
                    if (on) next.delete(item);
                    else next.add(item);
                    return next;
                  })
                }
              />
              <span className={on ? "cb on" : "cb"} aria-hidden="true">
                {on && <Ic name="check" />}
              </span>
              {item}
            </label>
          );
        })}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button type="button" className="btn out" style={{ flex: 1 }} onClick={onChooseAnother}>
            Choose another
          </button>
          <button type="button" className={all ? "btn pri" : "btn pri dis"} style={{ flex: 1 }} disabled={!all} onClick={onUse}>
            Use this
          </button>
        </div>
      </div>
    </section>
  );
}
