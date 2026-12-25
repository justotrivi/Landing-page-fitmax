"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { fechaLarga, nombreMes } from "@/lib/fechas";
import { diaSemana, sumarDias } from "@/lib/horarios";
import { DIAS } from "@/lib/schema";

export type EstadoDia = "libre" | "cerrado" | "pasado" | "sin-cupo" | "fuera-de-rango";

const MOTIVOS: Record<Exclude<EstadoDia, "libre">, string> = {
  cerrado: "cerrado",
  pasado: "fecha pasada",
  "sin-cupo": "sin horas disponibles",
  "fuera-de-rango": "fuera del periodo de reservas",
};

type Props = {
  hoy: string;
  maximo: string;
  inicio: string | null;
  fin: string | null;
  estado: (fecha: string) => EstadoDia;
  onElegir: (fecha: string) => void;
};

const primeroDe = (fecha: string) => `${fecha.slice(0, 7)}-01`;

function sumarMeses(fecha: string, n: number): string {
  const d = new Date(`${primeroDe(fecha)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/** Mismo día del mes n meses después (o el último día si no existe). */
function mismoDia(fecha: string, n: number): string {
  const base = sumarMeses(fecha, n);
  const ultimo = sumarDias(sumarMeses(base, 1), -1);
  const dia = `${base.slice(0, 8)}${fecha.slice(8)}`;
  return dia.slice(8) > ultimo.slice(8) ? ultimo : dia;
}

export function Calendario({ hoy, maximo, inicio, fin, estado, onElegir }: Props) {
  const [foco, setFoco] = useState(inicio ?? hoy);
  const rejilla = useRef<HTMLDivElement>(null);
  const mes = primeroDe(foco);
  const celdas: (string | null)[] = Array<string | null>(DIAS.indexOf(diaSemana(mes))).fill(null);
  for (let d = mes; d.slice(0, 7) === mes.slice(0, 7); d = sumarDias(d, 1)) celdas.push(d);
  while (celdas.length % 7) celdas.push(null);

  const acotar = (f: string) => (f < hoy ? hoy : f > maximo ? maximo : f);

  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    const columna = DIAS.indexOf(diaSemana(foco));
    const destinos: Record<string, () => string> = {
      ArrowLeft: () => sumarDias(foco, -1),
      ArrowRight: () => sumarDias(foco, 1),
      ArrowUp: () => sumarDias(foco, -7),
      ArrowDown: () => sumarDias(foco, 7),
      Home: () => sumarDias(foco, -columna),
      End: () => sumarDias(foco, 6 - columna),
      PageUp: () => mismoDia(foco, -1),
      PageDown: () => mismoDia(foco, 1),
    };
    const destino = destinos[e.key];
    if (!destino) return;
    e.preventDefault();
    const nuevo = acotar(destino());
    setFoco(nuevo);
    requestAnimationFrame(() => {
      rejilla.current?.querySelector<HTMLButtonElement>(`[data-fecha="${nuevo}"]`)?.focus();
    });
  }

  return (
    <div className="calendario">
      <div className="calendario-mes">
        <button type="button" onClick={() => setFoco(acotar(sumarMeses(foco, -1)))} disabled={mes <= primeroDe(hoy)} aria-label="Mes anterior">
          ←
        </button>
        <span aria-live="polite">{nombreMes(mes)}</span>
        <button type="button" onClick={() => setFoco(acotar(sumarMeses(foco, 1)))} disabled={mes >= primeroDe(maximo)} aria-label="Mes siguiente">
          →
        </button>
      </div>
      <div role="grid" aria-label={nombreMes(mes)} ref={rejilla} onKeyDown={teclas}>
        <div role="row" className="semana cabeza">
          {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d, i) => (
            <span role="columnheader" aria-label={DIAS[i]} key={d}>
              {d}
            </span>
          ))}
        </div>
        {Array.from({ length: celdas.length / 7 }, (_, fila) => (
          <div role="row" className="semana" key={fila}>
            {celdas.slice(fila * 7, fila * 7 + 7).map((fecha, i) => {
              if (!fecha) return <span role="gridcell" key={i} />;
              const est = estado(fecha);
              const elegido = fecha === inicio || fecha === fin;
              const enRango = !!inicio && !!fin && fecha > inicio && fecha < fin;
              const extremo = fecha === inicio && fin ? ", llegada" : fecha === fin ? ", salida" : "";
              return (
                <span role="gridcell" aria-selected={elegido || enRango} key={fecha}>
                  <button
                    type="button"
                    data-fecha={fecha}
                    data-estado={est}
                    className={elegido ? "dia elegido" : enRango ? "dia rango" : "dia"}
                    tabIndex={fecha === foco ? 0 : -1}
                    aria-disabled={est !== "libre"}
                    aria-pressed={elegido}
                    aria-label={fechaLarga(fecha) + extremo + (est === "libre" ? "" : `, no disponible: ${MOTIVOS[est]}`)}
                    onClick={() => {
                      setFoco(fecha);
                      if (est === "libre") onElegir(fecha);
                    }}
                  >
                    {Number(fecha.slice(8))}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="leyenda">Los días tachados están cerrados.</p>
    </div>
  );
}
