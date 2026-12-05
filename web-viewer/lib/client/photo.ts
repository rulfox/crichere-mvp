/**
 * Profile photo: pick → crop → JPEG → S3 (docs/WEB-W2.md D17). The crop math is the app's
 * PhotoCropSheet.kt: the picture fills the window at zoom 1, zoom goes to 5×, pan is clamped so
 * the window never shows past the edge, and the output is at most 1024 px, JPEG quality 0.88.
 */

export const MAX_PICK_BYTES = 5 * 1024 * 1024;
export const MAX_DECODE_DIMENSION = 2048;
export const OUTPUT_SIZE = 1024;
export const JPEG_QUALITY = 0.88;
export const MAX_ZOOM = 5;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type CropSquare = { left: number; top: number; side: number };
export type Pan = { x: number; y: number };

/** Why a picked file was refused before decoding; null when it may be tried. */
export function pickProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return "type";
  if (file.size > MAX_PICK_BYTES) return "size";
  return null;
}

/** Scale at which the image just covers the window. */
export function baseScale(imageW: number, imageH: number, window: number): number {
  return Math.max(window / imageW, window / imageH);
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(1, zoom));
}

/** Keeps the window inside the picture. */
export function clampPan(pan: Pan, zoom: number, imageW: number, imageH: number, window: number): Pan {
  const s = baseScale(imageW, imageH, window) * zoom;
  const maxX = Math.max(0, (imageW * s - window) / 2);
  const maxY = Math.max(0, (imageH * s - window) / 2);
  return { x: Math.min(maxX, Math.max(-maxX, pan.x)), y: Math.min(maxY, Math.max(-maxY, pan.y)) };
}

/** The square of the image (in image pixels) the window covers. */
export function cropSquare(pan: Pan, zoom: number, imageW: number, imageH: number, window: number): CropSquare {
  const s = baseScale(imageW, imageH, window) * zoom;
  const side = window / s;
  return { left: imageW / 2 - pan.x / s - side / 2, top: imageH / 2 - pan.y / s - side / 2, side };
}

/** The app's encodeCrop clamping: whole pixels, inside the image, never upscaled past the crop. */
export function outputRect(square: CropSquare, imageW: number, imageH: number) {
  const left = Math.min(imageW - 1, Math.max(0, Math.round(square.left)));
  const top = Math.min(imageH - 1, Math.max(0, Math.round(square.top)));
  const side = Math.max(1, Math.min(Math.round(square.side), imageW - left, imageH - top));
  return { left, top, side, out: Math.min(side, OUTPUT_SIZE) };
}

/** "IMG_2041.jpg · 2.4 MB" (app uploadCaption). */
export function uploadCaption(name: string | null, bytes: number | null): string {
  const label = name ?? "profile-photo.jpg";
  if (bytes == null) return label;
  const size = bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
  return `${label} · ${size}`;
}

/** Decodes a picked file, EXIF-rotated, with its longest side at most 2048 px. */
export async function decodePhoto(file: Blob): Promise<ImageBitmap> {
  const probe = await createImageBitmap(file, { imageOrientation: "from-image" });
  const longest = Math.max(probe.width, probe.height);
  if (longest <= MAX_DECODE_DIMENSION) return probe;
  const scale = MAX_DECODE_DIMENSION / longest;
  probe.close();
  return createImageBitmap(file, {
    imageOrientation: "from-image",
    resizeWidth: Math.round(probe.width * scale),
    resizeHeight: Math.round(probe.height * scale),
    resizeQuality: "high",
  });
}

/** Crops and encodes as JPEG. Drawing to a canvas also drops EXIF (GPS included). */
export async function encodeCrop(image: ImageBitmap, square: CropSquare): Promise<Blob> {
  const r = outputRect(square, image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = r.out;
  canvas.height = r.out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, r.left, r.top, r.side, r.side, 0, 0, r.out, r.out);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode"))), "image/jpeg", JPEG_QUALITY),
  );
}

/** Payment screenshots: whole image, longest side at most 2048 px, JPEG 90 (PaymentProof.kt). */
export const PROOF_JPEG_QUALITY = 0.9;

/** Re-encodes a decoded screenshot as JPEG (drops EXIF); `decodePhoto` already capped the size. */
export async function encodeWhole(image: ImageBitmap, quality = PROOF_JPEG_QUALITY): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.drawImage(image, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode"))), "image/jpeg", quality),
  );
}

/** "IMG_2041.png" → "IMG_2041.jpg" (the app keeps the base name; default payment-proof.jpg). */
export function jpegName(name: string | null | undefined, fallback = "payment-proof.jpg"): string {
  const base = (name ?? "").replace(/\.[^./\\]*$/, "").trim();
  return base ? `${base}.jpg` : fallback;
}

export type UploadTarget = { uploadUrl: string; fields: Record<string, string>; key: string };

/**
 * The photo's URL, as the app's uploadPhotoViaPresignedPost: `uploadUrl + key`, plus a random
 * `?v=` so image caches never serve an older picture (S3 ignores it).
 */
export function uploadedUrl(target: UploadTarget, random: () => number = Math.random): string {
  return `${target.uploadUrl}${target.key}?v=${Math.floor(random() * 2 ** 52).toString(36)}`;
}

/**
 * S3 presigned POST: the policy fields first, the file last (S3 ignores fields after `file`).
 * XHR rather than fetch for upload progress. Resolves with the photo's URL.
 */
export function uploadToS3(
  target: UploadTarget,
  blob: Blob,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
  fileName = "profile.jpg",
): Promise<string> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(target.fields)) form.append(name, value);
    // The policy's {"Content-Type": "image/jpeg"} is checked against this plain field (app: PhotoUpload.kt).
    if (!("Content-Type" in target.fields)) form.append("Content-Type", "image/jpeg");
    form.append("file", blob, fileName);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", target.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve(uploadedUrl(target)) : reject(new Error(`S3 ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

/**
 * League banner (app encodeBannerCrop): a 16:9 window over the picture, saved as exactly
 * 1280×720, JPEG 0.85. The window is `winW`×`winH` on screen; the same zoom/pan rules apply.
 */
export const BANNER_W = 1280;
export const BANNER_H = 720;
export const BANNER_JPEG_QUALITY = 0.85;

export type CropRect = { left: number; top: number; width: number; height: number };

export function baseScaleRect(imageW: number, imageH: number, winW: number, winH: number): number {
  return Math.max(winW / imageW, winH / imageH);
}

export function clampPanRect(pan: Pan, zoom: number, imageW: number, imageH: number, winW: number, winH: number): Pan {
  const s = baseScaleRect(imageW, imageH, winW, winH) * zoom;
  const maxX = Math.max(0, (imageW * s - winW) / 2);
  const maxY = Math.max(0, (imageH * s - winH) / 2);
  return { x: Math.min(maxX, Math.max(-maxX, pan.x)), y: Math.min(maxY, Math.max(-maxY, pan.y)) };
}

/** The part of the image (in image pixels) the window covers. */
export function cropRect(pan: Pan, zoom: number, imageW: number, imageH: number, winW: number, winH: number): CropRect {
  const s = baseScaleRect(imageW, imageH, winW, winH) * zoom;
  const width = winW / s;
  const height = winH / s;
  return { left: imageW / 2 - pan.x / s - width / 2, top: imageH / 2 - pan.y / s - height / 2, width, height };
}

/** Clamped inside the image, whole pixels. */
export function bannerSource(r: CropRect, imageW: number, imageH: number) {
  const width = Math.max(1, Math.min(Math.round(r.width), imageW));
  const height = Math.max(1, Math.min(Math.round(r.height), imageH));
  const left = Math.min(imageW - width, Math.max(0, Math.round(r.left)));
  const top = Math.min(imageH - height, Math.max(0, Math.round(r.top)));
  return { left, top, width, height };
}

export async function encodeBanner(image: ImageBitmap, r: CropRect): Promise<Blob> {
  const src = bannerSource(r, image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = BANNER_W;
  canvas.height = BANNER_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, src.left, src.top, src.width, src.height, 0, 0, BANNER_W, BANNER_H);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode"))), "image/jpeg", BANNER_JPEG_QUALITY),
  );
}
