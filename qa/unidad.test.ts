import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rangoPersonas, validarConfig, type Config } from "@/lib/schema";
import { ahoraEnZona, disponibilidad } from "@/lib/horarios";
import { construirMensaje, enlaceWhatsApp, limpiarNombre } from "@/lib/mensaje";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const archivos = readdirSync(path.join(raiz, "configs")).filter((f) => f.endsWith(".json"));
const leer = (f: string) => JSON.parse(readFileSync(path.join(raiz, "configs", f), "utf8"));
const demo = (s: string) => validarConfig(leer(`${s}.json`), s);
const serv = (c: Config, id: string) => c.servicios.find((s) => s.id === id)!;
const horas = (c: Config, id: string, fecha: string, ahora = { fecha: "2027-01-04", minutos: 0 }) =>
  disponibilidad(c, serv(c, id), fecha, ahora).turnos.map((t) => t.minutos);

const base = () => leer("restaurante.json");
const nocturno = () => {
  const d = base();
  for (const dia of Object.keys(d.horarios)) d.horarios[dia] = [{ abre: "18:00", cierra: "03:00" }];
  d.reserva = { intervalo_min: 30, anticipacion_min: 30 };
  d.servicios = [{ id: "mesa", nombre: "Mesa", descripcion: "Mesa.", precio: 0 }];
  return validarConfig(d, "nocturno");
};

describe("configs", () => {
  it.each(archivos)("%s cumple el esquema y es demo con número de relleno", (f) => {
    const c = validarConfig(leer(f), f);
    expect(c.demo).toBe(true);
    expect(c.numero_whatsapp).toMatch(/^\d{10,15}$/);
  });

  it.each([
    ["nicho", (d: any) => (d.nicho = "bar")],
    ["color_primario", (d: any) => (d.color_primario = "red")],
    ["numero_whatsapp", (d: any) => (d.numero_whatsapp = "+57 300 000 0000")],
    ["nombre", (d: any) => delete d.nombre],
    ["servicios.0.precio", (d: any) => (d.servicios[0].precio = "10.000")],
    ["horarios.lunes", (d: any) => delete d.horarios.lunes],
    ["logo_url", (d: any) => (d.logo_url = "//evil.test/x.svg")],
    ["zona_horaria", (d: any) => (d.zona_horaria = "Bogota")],
  ] as [string, (d: any) => unknown][])("rechaza %s indicando archivo y campo", (campo, romper) => {
    const d = base();
    romper(d);
    expect(() => validarConfig(d, "x.json")).toThrow(`x.json → ${campo}`);
  });
});

describe("horarios", () => {
  it("usa la zona del negocio", () => {
    expect(ahoraEnZona("America/Bogota", new Date("2027-01-01T03:30:00Z"))).toEqual({ fecha: "2026-12-31", minutos: 1350 });
  });
  it("día cerrado y horario por servicio", () => {
    const c = demo("restaurante");
    expect(horas(c, "menu-brasa", "2027-01-04")).toEqual([]);
    expect(horas(c, "almuerzo-mercado", "2027-01-09")).toEqual([]);
    expect(horas(c, "almuerzo-mercado", "2027-01-08").at(-1)).toBe(14 * 60);
  });
  it("el último turno respeta duracion_min", () => {
    const c = demo("restaurante");
    expect(horas(c, "menu-brasa", "2027-01-05").at(-1)).toBe(20 * 60);
    expect(horas(c, "mesa-celebracion", "2027-01-05").at(-1)).toBe(19 * 60 + 30);
  });
  it("anticipación y horas pasadas", () => {
    const c = demo("restaurante");
    expect(horas(c, "menu-brasa", "2027-01-05", { fecha: "2027-01-05", minutos: 13 * 60 + 1 })[0]).toBe(15 * 60 + 30);
    expect(horas(c, "menu-brasa", "2027-01-05", { fecha: "2027-01-06", minutos: 0 })).toEqual([]);
  });
  it("cruce de medianoche", () => {
    const t = horas(nocturno(), "mesa", "2027-01-08");
    expect(t).toContain(25 * 60);
    expect(t.at(-1)).toBe(26 * 60 + 30);
  });
  it("a las 00:10 todavía se puede reservar la 1:00 de esa misma noche", () => {
    const c = nocturno();
    const ahora = { fecha: "2027-01-09", minutos: 10 };
    const anoche = horas(c, "mesa", "2027-01-08", ahora);
    const hoy = horas(c, "mesa", "2027-01-09", ahora);
    expect(anoche.includes(25 * 60) || hoy.includes(60)).toBe(true);
  });
});

describe("personas por servicio", () => {
  it("respeta los rangos declarados en las demos", () => {
    const r = demo("restaurante");
    expect(rangoPersonas(r, serv(r, "mesa-barra"))).toEqual({ min: 2, max: 2 });
    expect(rangoPersonas(r, serv(r, "mesa-celebracion"))).toEqual({ min: 6, max: 10 });
    const h = demo("hotel");
    expect(rangoPersonas(h, serv(h, "habitacion-guadua")).max).toBe(2);
  });
});

describe("mensaje de WhatsApp", () => {
  const c = demo("restaurante");
  const nombre = "José Ñandú & Cía #1 +57 100% 😀 ¿?=";
  it("ida y vuelta de la codificación", () => {
    const texto = construirMensaje(c, { servicio: serv(c, "menu-brasa"), fecha: "2027-01-08", hora: 1170, personas: 3, nombre });
    const url = new URL(enlaceWhatsApp(c.numero_whatsapp, texto));
    expect(url.pathname).toBe(`/${c.numero_whatsapp}`);
    expect(url.searchParams.get("text")).toBe(texto);
    expect(texto).toContain(`A nombre de: ${nombre}\n`);
    expect(texto).toContain("Fecha: viernes 8 de enero de 2027");
    expect(texto).toContain("$ 435.000");
  });
  it("la madrugada lleva la fecha real", () => {
    const n = nocturno();
    const texto = construirMensaje(n, { servicio: n.servicios[0]!, fecha: "2026-12-31", hora: 1500, personas: 2, nombre: "A" });
    expect(texto).toContain("madrugada del viernes 1 de enero de 2027");
  });
  it("estadía que cruza de año", () => {
    const h = demo("hotel");
    const texto = construirMensaje(h, { servicio: serv(h, "suite-niebla"), fecha: "2026-12-30", salida: "2027-01-02", hora: 900, personas: 2, nombre: "A" });
    expect(texto).toContain("Noches: 3");
    expect(texto).toContain("$ 1.380.000");
  });
  it("un nombre recortado en mitad de un emoji no rompe el enlace", () => {
    expect(() => encodeURIComponent(limpiarNombre("a".repeat(59) + "😀"))).not.toThrow();
  });
});

describe("coherencia de datos de las demos", () => {
  it("el desayuno no se ofrece después de las 11", () => {
    expect(horas(demo("hotel"), "desayuno-finca", "2027-01-08").at(-1)).toBeLessThanOrEqual(11 * 60);
  });
  it("la caminata de 5 h no empieza por la tarde", () => {
    expect(horas(demo("hotel"), "caminata-cocora", "2027-01-08").at(-1)).toBeLessThanOrEqual(12 * 60);
  });
});
