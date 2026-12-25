import type { Config } from "@/lib/schema";

export function Cabecera({ config }: { config: Config }) {
  return (
    <header className="cabecera">
      <div className="ancho">
        <div className="cabecera-fila">
          <span className="placa">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={config.logo_url} alt={`Logo de ${config.nombre}`} />
          </span>
          {config.demo && <span className="sello">Demostración</span>}
        </div>
        <h1>{config.nombre}</h1>
        {config.eslogan && <p className="eslogan">{config.eslogan}</p>}
        {(config.ciudad || config.direccion) && (
          <p className="lugar">{[config.direccion, config.ciudad].filter(Boolean).join(", ")}</p>
        )}
      </div>
    </header>
  );
}
