import { DIAS, type Config, type Dia, type Horarios, type Servicio } from "./schema";

/** Fechas como "AAAA-MM-DD"; horas como minutos desde las 00:00 del día de servicio. */
export type Ahora = { fecha: string; minutos: number };
export type Turno = { minutos: number; madrugada: boolean };
export type Motivo = "pasado" | "fuera-de-rango" | "cerrado" | "sin-cupo";

const MIN_DIA = 1440;

export function fechaUTC(fecha: string): Date {
  return new Date(`${fecha}T00:00:00Z`);
}

export function sumarDias(fecha: string, dias: number): string {
  const d = fechaUTC(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((fechaUTC(hasta).getTime() - fechaUTC(desde).getTime()) / 86_400_000);
}

export function diaSemana(fecha: string): Dia {
  return DIAS[(fechaUTC(fecha).getUTCDay() + 6) % 7]!;
}

export function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h! * 60 + m!;
}

/** Fecha y hora actuales en la zona horaria del negocio. */
export function ahoraEnZona(zona: string, instante: Date = new Date()): Ahora {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instante);
  const v = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)!.value;
  return { fecha: `${v("year")}-${v("month")}-${v("day")}`, minutos: Number(v("hour")) * 60 + Number(v("minute")) };
}

export function horariosDe(config: Config, servicio: Servicio | null): Horarios {
  return servicio?.horarios ?? config.horarios;
}

export function disponibilidad(
  config: Config,
  servicio: Servicio | null,
  fecha: string,
  ahora: Ahora,
): { turnos: Turno[]; motivo: Motivo | null } {
  const distancia = diasEntre(ahora.fecha, fecha);
  // La noche de ayer sigue vigente mientras queden turnos de madrugada.
  if (distancia < -1) return { turnos: [], motivo: "pasado" };
  if (distancia > config.reserva.dias_max) return { turnos: [], motivo: "fuera-de-rango" };

  const franjas = horariosDe(config, servicio)[diaSemana(fecha)];
  if (franjas.length === 0) return { turnos: [], motivo: distancia < 0 ? "pasado" : "cerrado" };

  const { intervalo_min, anticipacion_min } = config.reserva;
  // En estadías solo se elige la hora de llegada: la duración no aplica.
  const duracion = servicio && servicio.unidad !== "noche" ? (servicio.duracion_min ?? 0) : 0;
  const desde = ahora.minutos + anticipacion_min;
  const minutos = new Set<number>();

  for (const { abre, cierra } of franjas) {
    const inicio = aMinutos(abre);
    let fin = aMinutos(cierra);
    if (fin <= inicio) fin += MIN_DIA;
    for (let t = inicio; t < fin && t + duracion <= fin; t += intervalo_min) {
      if (distancia * MIN_DIA + t >= desde) minutos.add(t);
    }
  }

  const turnos = [...minutos]
    .sort((a, b) => a - b)
    .map((t) => ({ minutos: t, madrugada: t >= MIN_DIA }));
  return { turnos, motivo: turnos.length ? null : distancia < 0 ? "pasado" : "sin-cupo" };
}
