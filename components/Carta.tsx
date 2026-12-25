import { etiquetaUnidad, formatearPrecio } from "@/lib/precios";
import type { Config, Servicio } from "@/lib/schema";

type Props = { config: Config; elegido: string | null; onElegir: (id: string) => void };

export function Carta({ config, elegido, onElegir }: Props) {
  const grupos = new Map<string, Servicio[]>();
  for (const s of config.servicios) {
    const clave = s.categoria ?? "";
    grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
  }

  return (
    <>
      {[...grupos].map(([categoria, servicios]) => (
        <div className="grupo" key={categoria || "general"}>
          {categoria && <h3>{categoria}</h3>}
          {servicios.map((s) => (
            <label className="renglon" key={s.id}>
              <input
                type="radio"
                name="servicio"
                value={s.id}
                checked={elegido === s.id}
                onChange={() => onElegir(s.id)}
              />
              <span className="renglon-linea">
                <span className="renglon-nombre">{s.nombre}</span>
                <span className="guia" aria-hidden="true" />
                <span className="renglon-precio">{formatearPrecio(s.precio, config.moneda)}</span>
              </span>
              <span className="renglon-detalle">
                <span>{s.descripcion}</span>
                <span className="renglon-unidad">
                  {[s.precio ? etiquetaUnidad(s.unidad) : "", s.duracion_min ? duracion(s.duracion_min) : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </label>
          ))}
        </div>
      ))}
    </>
  );
}

function duracion(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}
