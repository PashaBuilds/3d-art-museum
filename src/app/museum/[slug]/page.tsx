import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getAllArtistSlugs, getArtistWithPaintings } from "@/db/queries";
import { GalleryScene } from "@/components/gallery/GalleryScene";

export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getAllArtistSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getArtistWithPaintings(slug);
  return {
    title: data
      ? `${data.artist.name} — Museum`
      : "Museum",
  };
}

export default async function MuseumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getArtistWithPaintings(slug);
  if (!data || data.paintings.length === 0) notFound();
  return <GalleryScene data={data} />;
}
