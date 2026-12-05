import { describe, expect, it } from "vitest";
import { bannerSource, clampPanRect, cropRect, clampPan, clampZoom, cropSquare, jpegName, outputRect, pickProblem, uploadCaption, uploadedUrl } from "./photo";

describe("photo crop (PhotoCropSheet.kt)", () => {
  it("refuses other types and files over 5 MB", () => {
    expect(pickProblem({ type: "image/png", size: 1000 })).toBeNull();
    expect(pickProblem({ type: "image/heic", size: 1000 })).toBe("type");
    expect(pickProblem({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).toBe("size");
  });

  it("at zoom 1 the window covers the centre square of the short side", () => {
    expect(cropSquare({ x: 0, y: 0 }, 1, 2000, 1000, 230)).toEqual({ left: 500, top: 0, side: 1000 });
  });

  it("zoom is 1 to 5, and pan never shows past the picture", () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(9)).toBe(5);
    // 2000x1000 at window 230: scale 0.23, drawn 460x230, so x may move ±115 and y not at all.
    expect(clampPan({ x: 500, y: 40 }, 1, 2000, 1000, 230)).toEqual({ x: 115, y: 0 });
    const s = cropSquare(clampPan({ x: 500, y: 0 }, 1, 2000, 1000, 230), 1, 2000, 1000, 230);
    expect(s.left).toBeCloseTo(0);
  });

  it("output is whole pixels inside the image, at most 1024 and never upscaled", () => {
    expect(outputRect({ left: -0.4, top: 0, side: 2000.2 }, 2000, 2000)).toEqual({ left: 0, top: 0, side: 2000, out: 1024 });
    expect(outputRect({ left: 10, top: 10, side: 300 }, 400, 400).out).toBe(300);
  });

  it("caption and uploaded URL match the app", () => {
    expect(uploadCaption("IMG_2041.jpg", 2.4 * 1_048_576)).toBe("IMG_2041.jpg · 2.4 MB");
    expect(uploadCaption(null, 2048)).toBe("profile-photo.jpg · 2 KB");
    const url = uploadedUrl({ uploadUrl: "https://b.s3.ap-south-1.amazonaws.com/", key: "users/u/p.jpg", fields: {} }, () => 0.5);
    expect(url).toMatch(/^https:\/\/b\.s3\.ap-south-1\.amazonaws\.com\/users\/u\/p\.jpg\?v=[0-9a-z]+$/);
  });

  it("names a re-encoded screenshot .jpg (PaymentProof.kt)", () => {
    expect(jpegName("Screenshot 2026-09-26.png")).toBe("Screenshot 2026-09-26.jpg");
    expect(jpegName("receipt")).toBe("receipt.jpg");
    expect(jpegName(null)).toBe("payment-proof.jpg");
    expect(jpegName(".png")).toBe("payment-proof.jpg");
  });
});

describe("banner crop (encodeBannerCrop)", () => {
  it("covers the 16:9 window at zoom 1 and centres it", () => {
    // 2000×2000 picture under a 320×180 window: scale 0.16, the window covers 2000×1125.
    const r = cropRect({ x: 0, y: 0 }, 1, 2000, 2000, 320, 180);
    expect(r.width).toBeCloseTo(2000);
    expect(r.height).toBeCloseTo(1125);
    expect(r.top).toBeCloseTo(437.5);
    expect(bannerSource(r, 2000, 2000)).toEqual({ left: 0, top: 438, width: 2000, height: 1125 });
  });
  it("clamps the pan so the window stays on the picture", () => {
    expect(clampPanRect({ x: 50, y: 999 }, 1, 2000, 2000, 320, 180)).toEqual({ x: 0, y: 70 });
  });
});
