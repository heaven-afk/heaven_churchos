import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PRODUCT } from "@/config/brand";

const geistSans = localFont({
  src: "./fonts/Geist.ttf",
  weight: "100 900",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMono.ttf",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});
const inter = localFont({
  src: "./fonts/Inter.ttf",
  weight: "100 900",
  variable: "--font-presentation-inter",
  display: "swap",
  preload: false,
});
const outfit = localFont({
  src: "./fonts/Outfit.ttf",
  weight: "100 900",
  variable: "--font-presentation-outfit",
  display: "swap",
  preload: false,
});
const lora = localFont({
  src: "./fonts/Lora.ttf",
  weight: "400 700",
  variable: "--font-presentation-lora",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: PRODUCT.name,
    template: `%s — ${PRODUCT.name}`,
  },
  description: `${PRODUCT.name} — Church presentation and live production platform.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0b0d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${outfit.variable} ${lora.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="h-full">{children}</body>
    </html>
  );
}
