import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Planejador",
    short_name: "Planejador",
    description: "Hábitos, rotina, comida, treino e dinheiro num lugar só",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#e9e7e3",
    theme_color: "#e9e7e3",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
