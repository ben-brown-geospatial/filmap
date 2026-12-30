import type { Metadata } from "next";
import MapExplorer from "@/components/MapExplorer";
import { MAPS } from "@/maps";

const [home] = MAPS;

export const metadata: Metadata = {
  title: home.config.title,
  description: home.config.intro,
};

export default function Home() {
  return <MapExplorer {...home} />;
}
