import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyAuto — Garagem Pessoal",
    short_name: "MyAuto",
    description:
      "Painel interativo 3D para acompanhamento de manutenções preventivas, alertas e histórico do seu veículo.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#2563EB",
    lang: "pt-BR",
    icons: [
      {
        src: "/brand/myauto-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
