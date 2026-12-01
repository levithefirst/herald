import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Herald",
    short_name: "Herald",
    description: "The doorman for AI agents.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F3ED",
    theme_color: "#9E1C2B",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/herald-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
