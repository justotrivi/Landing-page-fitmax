import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Asistente } from "@/components/Asistente";
import { Cabecera } from "@/components/Cabecera";
import { marcaLegible, textoSobre } from "@/lib/color";
import { leerConfig, listarSlugs } from "@/lib/configs";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return listarSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const config = leerConfig(slug);
  const title = `${config.nombre} · Reservas`;
  const description = [config.eslogan, "Reserve por WhatsApp"].filter(Boolean).join(". ") + ".";
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: "es_CO", siteName: config.nombre, url: `/demo/${slug}` },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: false, follow: false },
    icons: { icon: config.logo_url },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  return { themeColor: leerConfig((await params).slug).color_primario };
}

export default async function Demo({ params }: Props) {
  const config = leerConfig((await params).slug);
  const marca = {
    "--marca": config.color_primario,
    "--sobre-marca": textoSobre(config.color_primario),
    "--marca-tinta": marcaLegible(config.color_primario),
  } as CSSProperties;

  return (
    <div className="demo" style={marca}>
      <Cabecera config={config} />
      <main>
        <Asistente config={config} />
      </main>
    </div>
  );
}
