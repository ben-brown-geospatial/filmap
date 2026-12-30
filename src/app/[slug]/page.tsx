import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MapExplorer from "@/components/MapExplorer";
import { HOME_SLUG, MAPS } from "@/maps";

const pages = MAPS.filter(({ config }) => config.slug !== HOME_SLUG);

export function generateStaticParams() {
  return pages.map(({ config }) => ({ slug: config.slug }));
}

async function findMap(params: PageProps<"/[slug]">["params"]) {
  const { slug } = await params;
  return pages.find(({ config }) => config.slug === slug) ?? notFound();
}

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const { config } = await findMap(params);
  return { title: config.title, description: config.intro };
}

export default async function Page({ params }: PageProps<"/[slug]">) {
  const map = await findMap(params);
  return <MapExplorer key={map.config.slug} {...map} />;
}
