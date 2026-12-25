import type { Servicio, Unidad } from "./schema";

const ETIQUETAS: Record<Unidad, string> = {
  reserva: "por reserva",
  persona: "por persona",
  noche: "por noche",
  sesion: "por sesión",
  trayecto: "por trayecto",
};

export function etiquetaUnidad(unidad: Unidad): string {
  return ETIQUETAS[unidad];
}

export function formatearPrecio(precio: number | null, moneda: string): string {
  if (precio === null) return "A consultar";
  if (precio === 0) return "Sin costo";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: moneda,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(precio)
    .replace(/[\u00a0\u202f]/g, " ");
}

/** Precio con su unidad: "$ 48.000 por persona". */
export function precioConUnidad(servicio: Servicio, moneda: string): string {
  const base = formatearPrecio(servicio.precio, moneda);
  return servicio.precio ? `${base} ${etiquetaUnidad(servicio.unidad)}` : base;
}

/** Total solo cuando depende de la cantidad (noches o personas); null si no aplica. */
export function calcularTotal(
  servicio: Servicio,
  { personas, noches }: { personas: number; noches: number },
): number | null {
  if (servicio.precio === null) return null;
  if (servicio.unidad === "noche") return noches > 0 ? servicio.precio * noches : null;
  if (servicio.unidad === "persona") return servicio.precio * personas;
  return null;
}
