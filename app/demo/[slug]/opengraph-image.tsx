import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { textoSobre } from "@/lib/color";
import { leerConfig, listarSlugs } from "@/lib/configs";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Reservas por WhatsApp";
export const dynamicParams = false;

export function generateStaticParams() {
  return listarSlugs().map((slug) => ({ slug }));
}

// Fuentes desde node_modules (Satori no lee woff2): el build no depende de la red.
const fuente = (paquete: string, archivo: string) =>
  readFileSync(path.join(process.cwd(), "node_modules/@fontsource", paquete, "files", archivo));

export default async function Imagen({ params }: { params: Promise<{ slug: string }> }) {
  const config = leerConfig((await params).slug);
  const texto = textoSobre(config.color_primario);
  const largo = config.nombre.length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "64px 96px",
          textAlign: "center",
          background: config.color_primario,
          color: texto,
          fontFamily: "Grotesca",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            fontFamily: "Display",
            fontSize: largo > 36 ? 76 : largo > 22 ? 100 : 128,
            lineHeight: 1.02,
          }}
        >
          {config.nombre}
        </div>
        {config.eslogan && (
          <div style={{ display: "flex", justifyContent: "center", fontSize: 40, lineHeight: 1.3, marginTop: 32 }}>
            {config.eslogan}
          </div>
        )}
        <div style={{ display: "flex", width: 560, marginTop: 48, borderTop: `3px dashed ${texto}` }} />
        <div style={{ display: "flex", fontSize: 30, marginTop: 28 }}>
          {[config.ciudad, "Reservas por WhatsApp", config.demo ? "Demostración" : null].filter(Boolean).join(" · ")}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Display", data: fuente("bodoni-moda", "bodoni-moda-latin-500-normal.woff"), weight: 400 },
        { name: "Grotesca", data: fuente("schibsted-grotesk", "schibsted-grotesk-latin-400-normal.woff"), weight: 400 },
      ],
    },
  );
}
