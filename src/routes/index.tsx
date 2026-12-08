import { createFileRoute } from "@tanstack/react-router";
import { GardenExperience } from "@/components/GardenExperience";

const title = "Taman Burgundy & Navy — Animasi Pasangan";
const description =
  "Pasangan berjalan di taman bunga burgundy dan navy, dikelilingi hewan dan kupu-kupu dalam animasi yang menyesuaikan ukuran layar.";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GardenExperience,
});
