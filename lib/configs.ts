import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { validarConfig, type Config } from "./schema";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const carpeta = () => path.join(process.cwd(), "configs");

export function listarSlugs(): string[] {
  const dir = carpeta();
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const slug = f.slice(0, -5);
      if (!SLUG.test(slug)) {
        throw new Error(`configs/${f}: el nombre del archivo es la ruta; usa minúsculas, números y guiones.`);
      }
      return slug;
    })
    .sort();
}

export function leerConfig(slug: string): Config {
  const archivo = `configs/${slug}.json`;
  if (!SLUG.test(slug)) throw new Error(`Slug no válido: ${slug}`);
  let datos: unknown;
  try {
    datos = JSON.parse(readFileSync(path.join(carpeta(), `${slug}.json`), "utf8"));
  } catch (e) {
    throw new Error(`${archivo}: no se pudo leer como JSON. ${(e as Error).message}`);
  }
  const config = validarConfig(datos, archivo);
  if (config.logo_url.startsWith("/") && !existsSync(path.join(process.cwd(), "public", config.logo_url))) {
    throw new Error(`${archivo} → logo_url: no existe el archivo public${config.logo_url}`);
  }
  return config;
}
