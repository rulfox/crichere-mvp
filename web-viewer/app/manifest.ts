import type { MetadataRoute } from "next";

/**
 * Web app manifest (docs/WEB-PUSH.md D39): lets iPhone and iPad add Crichere to the Home Screen as a
 * standalone web app, which is where iOS (16.4+) allows web push. Opens on the Leagues tab.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crichere",
    short_name: "Crichere",
    description: "Cricket leagues and live player auctions.",
    id: "/",
    start_url: "/leagues",
    scope: "/",
    display: "standalone",
    background_color: "#f5f6f1",
    theme_color: "#1b5e20",
    icons: [{ src: "/crichere-icon.png", sizes: "1024x1024", type: "image/png", purpose: "any" }],
  };
}
