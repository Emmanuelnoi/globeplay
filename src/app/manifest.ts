import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GlobePlay",
    short_name: "GlobePlay",
    description: "Explore Earth through play.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#050a12",
    theme_color: "#050a12",
    categories: ["education", "games"],
    icons: [{ src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" }],
    shortcuts: [
      { name: "Explore & Compare", url: "/" },
      { name: "Quiz Arcade", url: "/?mode=quiz" },
      { name: "World Expeditions", url: "/?mode=expeditions" },
      { name: "Rankings", url: "/?mode=rankings" },
    ],
  };
}
