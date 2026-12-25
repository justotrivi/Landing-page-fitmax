import { fechaLarga, horaConDia } from "./fechas";
import { diasEntre } from "./horarios";
import { calcularTotal, formatearPrecio, precioConUnidad } from "./precios";
import type { Config, Servicio } from "./schema";

export type Solicitud = {
  servicio: Servicio;
  /** Fecha de la cita o de llegada, "AAAA-MM-DD". */
  fecha: string;
  /** Minutos desde las 00:00 de `fecha`. */
  hora: number;
  /** Solo estadías. */
  salida?: string | null;
  /** Se ignora en clínicas. */
  personas: number;
  nombre: string;
};

export function limpiarNombre(nombre: string): string {
  // Se recorta por caracteres completos: cortar un emoji por la mitad rompería el enlace.
  return Array.from(nombre.replace(/\p{Surrogate}/gu, "").replace(/\s+/g, " ").trim()).slice(0, 60).join("");
}

export function construirMensaje(config: Config, s: Solicitud): string {
  const { servicio } = s;
  const lineas = [`Hola, ${config.nombre}. Quiero reservar:`, ""];
  const esEstadia = servicio.unidad === "noche";
  const noches = esEstadia && s.salida ? diasEntre(s.fecha, s.salida) : 0;
  const total = calcularTotal(servicio, { personas: s.personas, noches });
  const totalTexto = total === null ? "a consultar" : formatearPrecio(total, config.moneda);

  if (esEstadia) {
    lineas.push(
      `Alojamiento: ${servicio.nombre}`,
      `Llegada: ${fechaLarga(s.fecha)}`,
      `Salida: ${s.salida ? fechaLarga(s.salida) : "por definir"}`,
      `Hora de llegada: ${horaConDia(s.fecha, s.hora)}`,
      `Noches: ${noches}`,
      `Huéspedes: ${s.personas}`,
      `Total estimado: ${totalTexto}`,
    );
  } else {
    let etiqueta = "Experiencia";
    if (config.nicho === "clinica") etiqueta = "Tratamiento";
    else if (servicio.unidad === "trayecto") etiqueta = "Servicio";
    else if (config.nicho === "restaurante" && servicio.unidad === "reserva") etiqueta = "Reserva";
    lineas.push(
      `${etiqueta}: ${servicio.nombre}`,
      `Fecha: ${fechaLarga(s.fecha)}`,
      `Hora: ${horaConDia(s.fecha, s.hora)}`,
    );
    if (config.nicho !== "clinica") lineas.push(`Personas: ${s.personas}`);
    lineas.push(`Precio de referencia: ${precioConUnidad(servicio, config.moneda)}`);
    if (servicio.unidad === "persona" && total) lineas.push(`Total estimado: ${totalTexto}`);
  }

  lineas.push(`A nombre de: ${limpiarNombre(s.nombre)}`, "", "¿Me confirman disponibilidad?");
  if (config.demo) lineas.push("(mensaje de demostración)");
  return lineas.join("\n");
}

export function enlaceWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
