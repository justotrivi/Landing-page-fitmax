function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro! + 0.05) / (oscuro! + 0.05);
}

/** Blanco o negro, el que más contraste sobre el color dado (siempre >= 4.5:1). */
export function textoSobre(fondo: string): "#ffffff" | "#000000" {
  return contraste(fondo, "#ffffff") >= contraste(fondo, "#000000") ? "#ffffff" : "#000000";
}

/** El color de marca oscurecido lo necesario para leerse como texto sobre fondo claro. */
export function marcaLegible(hex: string, fondo = "#e8e8e8", minimo = 4.5): string {
  let color = hex.toLowerCase();
  while (contraste(color, fondo) < minimo) {
    color =
      "#" +
      [1, 3, 5]
        .map((i) => Math.floor(parseInt(color.slice(i, i + 2), 16) * 0.9).toString(16).padStart(2, "0"))
        .join("");
  }
  return color;
}
