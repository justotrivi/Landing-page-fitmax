import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

function urlSitio(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return /^https?:\/\//.test(url) ? url : `https://${url}`;
}

export const metadata: Metadata = {
  metadataBase: new URL(urlSitio()),
  title: "Reservas por WhatsApp",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO">
      <body>{children}</body>
    </html>
  );
}
