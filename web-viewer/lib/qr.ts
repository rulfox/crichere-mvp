import qrcode from "qrcode-generator";

/**
 * QR code for the UPI link on desktop join/claim (WEB-W3 D21), drawn in the browser as one SVG
 * path: no server route, works offline. Error correction M; the link is ASCII (every value is
 * percent-encoded by `upiLink`), so byte mode carries it as-is.
 */
export function qrPath(text: string): { size: number; d: string } {
  const qr = qrcode(0, "M");
  qr.addData(text, "Byte");
  qr.make();
  const size = qr.getModuleCount();
  let d = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
    }
  }
  return { size, d };
}
