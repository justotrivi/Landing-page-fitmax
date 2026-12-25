import Link from "next/link";
import { leerConfig, listarSlugs } from "@/lib/configs";

export default function Inicio() {
  const demos = listarSlugs().map((slug) => ({ slug, config: leerConfig(slug) }));
  return (
    <main className="indice">
      <h1>Reservas por WhatsApp</h1>
      <p>Demostraciones disponibles.</p>
      {demos.length === 0 ? (
        <p>Todavía no hay configuraciones. Agregue un archivo JSON en la carpeta configs.</p>
      ) : (
        <ul>
          {demos.map(({ slug, config }) => (
            <li key={slug}>
              <Link href={`/demo/${slug}`}>
                <span className="indice-color" style={{ background: config.color_primario }} />
                <span className="indice-nombre">{config.nombre}</span>
                <span className="indice-nicho">{config.nicho === "clinica" ? "clínica" : config.nicho}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
