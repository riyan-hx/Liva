import type { MetadataRoute } from "next";

/** Lets Liva be installed to the home screen / dock with its icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Liva",
    short_name: "Liva",
    description: "Plan your day, keep your goals moving, and ship your content.",
    id: "/today",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f5f7",
    theme_color: "#f5f5f7",
    icons: [
      { src: "/brand/liva-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/liva-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/liva-apple-touch.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
