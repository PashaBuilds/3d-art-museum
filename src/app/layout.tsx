import type { Metadata } from "next";
import { displaySerif, uiSans } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Timeline — A Museum of Art History",
  description:
    "A zoomable timeline of art history and walkable 3D galleries of its masters, built entirely from Wikipedia and Wikimedia Commons.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${displaySerif.variable} ${uiSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
