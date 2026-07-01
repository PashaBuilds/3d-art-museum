import { Cormorant_Garamond, Inter } from "next/font/google";

export const displaySerif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

export const uiSans = Inter({
  subsets: ["latin"],
  variable: "--font-ui",
});
