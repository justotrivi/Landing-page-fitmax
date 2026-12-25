import { z } from "zod";

export const NICHOS = ["restaurante", "hotel", "clinica"] as const;
export const UNIDADES = ["reserva", "persona", "noche", "sesion", "trayecto"] as const;
export const DIAS = [
  "lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo",
] as const;

export type Nicho = (typeof NICHOS)[number];
export type Unidad = (typeof UNIDADES)[number];
export type Dia = (typeof DIAS)[number];

const UNIDAD_POR_NICHO: Record<Nicho, Unidad> = {
  restaurante: "reserva",
  hotel: "noche",
  clinica: "sesion",
};

const texto = z.string().trim().min(1, "no puede estar vacío");
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'usa el formato "HH:MM" (00:00 a 23:59)');
const franja = z
  .strictObject({ abre: hora, cierra: hora })
  .refine((f) => f.abre !== f.cierra, "abre y cierra no pueden ser iguales");
const franjas = z.array(franja);

const horarios = z.strictObject({
  lunes: franjas,
  martes: franjas,
  miercoles: franjas,
  jueves: franjas,
  viernes: franjas,
  sabado: franjas,
  domingo: franjas,
});

const servicio = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "usa kebab-case: minúsculas, números y guiones"),
  nombre: texto,
  descripcion: texto,
  precio: z.number().int("el precio es un entero sin separadores").min(0).nullable(),
  unidad: z.enum(UNIDADES).optional(),
  categoria: texto.optional(),
  duracion_min: z.number().int().positive().max(24 * 60).optional(),
  personas_min: z.number().int().min(1).optional(),
  personas_max: z.number().int().min(1).optional(),
  /** Si existe, reemplaza al horario general para este servicio. */
  horarios: horarios.optional(),
});

function zonaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat("es-CO", { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

function monedaValida(moneda: string): boolean {
  return /^[A-Z]{3}$/.test(moneda) && Intl.supportedValuesOf("currency").includes(moneda);
}

export const configSchema = z
  .strictObject({
    nombre: texto,
    nicho: z.enum(NICHOS),
    color_primario: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'usa un color hex "#RRGGBB"'),
    logo_url: z
      .string()
      .regex(/^(\/(?!\/)[\w\-./]+|https:\/\/\S+)$/, 'usa "/logos/archivo.svg" o una URL https')
      .refine((u) => !u.includes(".."), 'no uses ".." en la ruta'),
    numero_whatsapp: z
      .string()
      .regex(/^\d{10,15}$/, "solo dígitos con indicativo del país (10 a 15), sin + ni espacios"),
    horarios,
    servicios: z.array(servicio).min(1, "incluye al menos un servicio"),
    eslogan: texto.optional(),
    ciudad: texto.optional(),
    direccion: texto.optional(),
    moneda: z.string().refine(monedaValida, "usa un código ISO 4217, p. ej. COP").default("COP"),
    zona_horaria: z.string().refine(zonaValida, "zona IANA no válida, p. ej. America/Bogota").default("America/Bogota"),
    demo: z.boolean().default(false),
    reserva: z
      .strictObject({
        intervalo_min: z.number().int().min(5).max(240).default(30),
        anticipacion_min: z.number().int().min(0).max(30 * 24 * 60).default(60),
        dias_max: z.number().int().min(1).max(365).default(60),
        personas_max: z.number().int().min(1).max(100).default(12),
      })
      .prefault({}),
  })
  .superRefine((c, ctx) => {
    const vistos = new Set<string>();
    c.servicios.forEach((s, i) => {
      if (vistos.has(s.id)) {
        ctx.addIssue({ code: "custom", path: ["servicios", i, "id"], message: `id repetido "${s.id}"` });
      }
      vistos.add(s.id);
      if (s.horarios && DIAS.every((d) => s.horarios?.[d].length === 0)) {
        ctx.addIssue({ code: "custom", path: ["servicios", i, "horarios"], message: "al menos un día debe estar abierto" });
      }
      const tope = c.reserva.personas_max;
      if (c.nicho === "clinica" && (s.personas_min !== undefined || s.personas_max !== undefined)) {
        ctx.addIssue({ code: "custom", path: ["servicios", i], message: 'personas_min y personas_max no aplican en nicho "clinica"' });
      }
      for (const campo of ["personas_min", "personas_max"] as const) {
        if ((s[campo] ?? 1) > tope) {
          ctx.addIssue({ code: "custom", path: ["servicios", i, campo], message: `supera el tope global reserva.personas_max (${tope})` });
        }
      }
      if ((s.personas_min ?? 1) > (s.personas_max ?? tope) && s.personas_max !== undefined) {
        ctx.addIssue({ code: "custom", path: ["servicios", i, "personas_min"], message: "personas_min no puede ser mayor que personas_max" });
      }
      if (s.unidad === "noche" && c.nicho !== "hotel") {
        ctx.addIssue({ code: "custom", path: ["servicios", i, "unidad"], message: '"noche" solo es válida en nicho "hotel"' });
      }
      if (s.unidad === "persona" && c.nicho === "clinica") {
        ctx.addIssue({ code: "custom", path: ["servicios", i, "unidad"], message: '"persona" no aplica en nicho "clinica"' });
      }
    });
    if (DIAS.every((d) => c.horarios[d].length === 0)) {
      ctx.addIssue({ code: "custom", path: ["horarios"], message: "al menos un día debe estar abierto" });
    }
  })
  .transform((c) => ({
    ...c,
    servicios: c.servicios.map((s) => ({ ...s, unidad: s.unidad ?? UNIDAD_POR_NICHO[c.nicho] })),
  }));

export type ConfigEntrada = z.input<typeof configSchema>;
export type Config = z.output<typeof configSchema>;
export type Servicio = Config["servicios"][number];
export type Horarios = Config["horarios"];
export type Franja = Horarios[Dia][number];

/** Valida un objeto ya parseado; lanza un Error con archivo y campo. */
export function validarConfig(datos: unknown, archivo: string): Config {
  const r = configSchema.safeParse(datos);
  if (r.success) return r.data;
  const detalle = r.error.issues
    .map((i) => `  - ${archivo} → ${i.path.join(".") || "(raíz)"}: ${i.message}`)
    .join("\n");
  throw new Error(`Configuración inválida en ${archivo}:\n${detalle}`);
}

/** Rango de personas permitido para un servicio (o el general si no hay servicio). */
export function rangoPersonas(config: Config, servicio: Servicio | null): { min: number; max: number } {
  return { min: servicio?.personas_min ?? 1, max: servicio?.personas_max ?? config.reserva.personas_max };
}
