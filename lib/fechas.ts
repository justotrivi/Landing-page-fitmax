import { fechaUTC, sumarDias } from "./horarios";

function formato(fecha: string, opciones: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", ...opciones }).format(fechaUTC(fecha));
}

/** "viernes 8 de enero de 2027" */
export function fechaLarga(fecha: string): string {
  return formato(fecha, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "");
}

/** "vie 8 ene" */
export function fechaCorta(fecha: string): string {
  return formato(fecha, { weekday: "short", day: "numeric", month: "short" }).replace(/ de |[,.]/g, (m) => (m === " de " ? " " : ""));
}

export function nombreMes(fecha: string): string {
  return formato(fecha, { month: "long", year: "numeric" });
}

/** "7:30 p. m." a partir de minutos desde las 00:00 (admite pasar de medianoche). */
export function hora12(minutos: number): string {
  const m = minutos % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}

/** Texto de la hora de un turno; aclara la fecha real si cae después de medianoche. */
export function horaConDia(fecha: string, minutos: number): string {
  if (minutos < 1440) return hora12(minutos);
  return `${hora12(minutos)} (madrugada del ${fechaLarga(sumarDias(fecha, 1))})`;
}
