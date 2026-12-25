// E2E de QA. Uso: npm run build && npm start -- -p 3100; node qa/e2e.cjs  (BASE y SHOTS opcionales)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.env.BASE || "http://localhost:3100";
const SHOTS = process.env.SHOTS || path.join(require("os").tmpdir(), "qa-shots");
const AHORA = new Date("2027-01-08T15:00:00Z"); // viernes 10:00 en Bogotá
const NOMBRE = "José Ñandú & Cía #1 +57 100% 😀";
const config = (s) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "configs", `${s}.json`), "utf8"));
const unidad = (c, s) => s.unidad || { restaurante: "reserva", hotel: "noche", clinica: "sesion" }[c.nicho];
const DEMOS = ["restaurante", "hotel", "clinica"];
fs.mkdirSync(SHOTS, { recursive: true });

let fallos = 0, ok = 0;
const notas = [];
const check = (cond, msg, extra = "") => {
  if (cond) ok++;
  else { fallos++; console.log("FALLA:", msg, extra); }
};

async function abrir(browser, slug, { width = 390, height = 844, zona = "America/Bogota", hora = AHORA } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, timezoneId: zona, hasTouch: width < 500 });
  context.setDefaultTimeout(8000);
  const enviados = [];
  await context.route("https://wa.me/**", (r) => { enviados.push(r.request().url()); return r.fulfill({ body: "ok" }); });
  const page = await context.newPage();
  const errores = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("response", (r) => r.status() >= 400 && errores.push(`${r.status()} ${r.url()}`));
  await page.clock.setFixedTime(hora);
  await page.goto(`${BASE}/demo/${slug}`, { waitUntil: "networkidle" });
  await page.locator(".dia").first().waitFor();
  return { context, page, errores, enviados };
}

const elegir = (page, id) => page.locator(`label.renglon:has(input[value="${id}"])`).click();
const dia = (page, f) => page.locator(`.dia[data-fecha="${f}"]`).click();
const libres = (page) => page.locator('.dia[data-estado="libre"]').evaluateAll((els) => els.map((e) => e.dataset.fecha));
const texto = (href) => new URL(href).searchParams.get("text");

async function completar(page, c, servicio, fecha) {
  await elegir(page, servicio.id);
  await dia(page, fecha || (await libres(page))[0]);
  if (unidad(c, servicio) === "noche") {
    const llegada = await page.locator(".dia.elegido").getAttribute("data-fecha");
    await dia(page, (await libres(page)).find((f) => f > llegada));
  }
  await page.locator(".horas button").first().click();
  await page.getByLabel("Nombre de quien reserva").fill(NOMBRE);
}

async function medir(page) {
  return page.evaluate(() => {
    const visible = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
    const chicos = [...document.querySelectorAll("a, button, label.renglon, input[type=text]")].filter(visible)
      .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || e.tagName).slice(0, 30), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; })
      .filter((r) => r.w < 44 || r.h < 44);
    const rgb = (c) => {
      const n = c.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
      const srgb = c.startsWith("color(");
      return { c: n.slice(0, 3).map((v) => (srgb ? v : v / 255)), a: n[3] ?? 1 };
    };
    const lum = (c) => { const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const fondo = (e) => { for (; e; e = e.parentElement) { const f = rgb(getComputedStyle(e).backgroundColor); if (f.a > 0.5) return f.c; } return [1, 1, 1]; };
    const contraste = [];
    for (const e of document.querySelectorAll("body *")) {
      if (!visible(e) || e.closest('[aria-disabled="true"], :disabled, [aria-hidden="true"]')) continue;
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const s = getComputedStyle(e);
      const [x, y] = [lum(rgb(s.color).c), lum(fondo(e))].sort((a, b) => b - a);
      const r = (x + 0.05) / (y + 0.05);
      const grande = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
      if (r < (grande ? 3 : 4.5)) contraste.push(`${e.textContent.trim().slice(0, 30)} ${r.toFixed(2)}`);
    }
    return { desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth, chicos, contraste,
      fuera: [...document.querySelectorAll("body *")].filter((e) => visible(e) && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName).slice(0, 5),
      recortados: [...document.querySelectorAll(".talon strong, .talon span")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) };
  });
}

async function seccion(nombre, fn) {
  try { await fn(); } catch (e) { check(false, `${nombre}: excepción`, e.message.split("\n").slice(0, 4).join(" | ")); }
}

(async () => {
  const browser = await chromium.launch();

  // 1. Responsive, táctiles, contraste y consola
  await seccion("responsive", async () => {
    for (const slug of DEMOS) {
      const c = config(slug);
      const s = c.servicios.reduce((a, b) => (b.nombre.length > a.nombre.length ? b : a));
      for (const width of [390, 320, 1280]) {
        const { context, page, errores } = await abrir(browser, slug, { width });
        await page.screenshot({ path: `${SHOTS}/${slug}-${width}-inicio.png` });
        await page.screenshot({ path: `${SHOTS}/${slug}-${width}-completa.png`, fullPage: true });
        await completar(page, c, s);
        await page.screenshot({ path: `${SHOTS}/${slug}-${width}-lleno.png` });
        const m = await medir(page);
        check(m.desborde <= 0 && !m.fuera.length, `${slug}@${width} scroll horizontal`, JSON.stringify([m.desborde, m.fuera]));
        if (width === 390) check(!m.chicos.length, `${slug}@390 táctiles <44px`, JSON.stringify(m.chicos.slice(0, 5)));
        else if (width === 320 && m.chicos.length) notas.push(`${slug}@320: ${m.chicos.length} táctiles <44px, p. ej. ${JSON.stringify(m.chicos[0])}`);
        check(!m.contraste.length, `${slug}@${width} contraste`, JSON.stringify(m.contraste.slice(0, 6)));
        if (m.recortados.length) notas.push(`${slug}@${width} talón recorta: ${m.recortados.join(" | ")}`);
        check(!errores.length, `${slug}@${width} consola`, errores.join(" / "));
        await context.close();
      }
    }
  });

  // 2. WhatsApp: todos los servicios de las 3 demos, con clic real
  await seccion("whatsapp", async () => {
    for (const slug of DEMOS) {
      const c = config(slug);
      for (const s of c.servicios) {
        const { context, page, errores, enviados } = await abrir(browser, slug);
        await completar(page, c, s);
        const href = await page.locator("a.enviar").getAttribute("href");
        const t = texto(href);
        const fecha = await page.locator(".dia.elegido").first().getAttribute("data-fecha");
        const [a, , d] = fecha.split("-").map(Number);
        check(href.startsWith(`https://wa.me/${c.numero_whatsapp}?text=`) && !/[ #\n]/.test(href), `${s.id} url`);
        check(t.includes(NOMBRE) && t.includes(s.nombre) && t.includes(c.nombre), `${s.id} nombre/servicio`, t);
        check(t.includes(` ${d} de enero de ${a}`), `${s.id} fecha ${fecha}`, t);
        check(t.endsWith("(mensaje de demostración)"), `${s.id} marca demo`);
        check(!/(\p{L}+): \1(?!\p{L})/iu.test(t), `${s.id} etiqueta repetida`, t);
        const per = /(Personas|Huéspedes): (\d+)/.exec(t);
        if (c.nicho === "clinica") check(!per, `${s.id} clínica sin personas`);
        else check(per && +per[2] >= (s.personas_min ?? 1) && +per[2] <= (s.personas_max ?? c.reserva.personas_max), `${s.id} personas fuera de rango`, per?.[0]);
        const [popup] = await Promise.all([context.waitForEvent("page"), page.locator("a.enviar").click()]);
        await popup.waitForLoadState();
        check(enviados.length === 1 && texto(enviados[0]) === t, `${s.id} clic abre el mismo mensaje`);
        check(!errores.length, `${s.id} consola`, errores.join(" / "));
        if (s === c.servicios[0]) console.log(`--- mensaje ${slug}\n${t}`);
        await context.close();
      }
    }
  });

  // 3. Zona horaria del navegador distinta: mismo resultado
  await seccion("zonas", async () => {
    for (const slug of DEMOS) {
      const hrefs = [];
      const c = config(slug);
      for (const zona of ["America/Bogota", "Asia/Tokyo", "Pacific/Honolulu"]) {
        const { context, page, errores } = await abrir(browser, slug, { zona, hora: new Date("2027-01-09T01:00:00Z") });
        await completar(page, c, c.servicios[0]);
        hrefs.push(await page.locator("a.enviar").getAttribute("href"));
        check(!errores.length, `${slug} ${zona} consola`, errores.join(" / "));
        await context.close();
      }
      check(new Set(hrefs).size === 1, `${slug} igual en 3 zonas`, hrefs.map(texto).join("\n---\n"));
    }
  });

  await seccion("cambio de servicio", async () => {
    const { context, page } = await abrir(browser, "restaurante");
    await elegir(page, "menu-brasa"); await dia(page, "2027-01-09"); await page.locator(".horas button").last().click();
    await elegir(page, "almuerzo-mercado");
    check((await page.locator(".dia.elegido").count()) === 0 && (await page.locator(".horas button").count()) === 0, "cambio de servicio limpia fecha");
    check(/no está disponible/.test(await page.locator(".aviso").innerText()), "aviso de fecha limpiada");
    await elegir(page, "menu-brasa"); await dia(page, "2027-01-12"); await page.locator(".horas button").last().click();
    await elegir(page, "almuerzo-mercado");
    check((await page.locator('.horas button[aria-pressed="true"]').count()) === 0 && (await page.locator(".dia.elegido").count()) === 1, "cambio de servicio limpia solo la hora");
    check((await page.locator('.dia[data-fecha="2027-01-11"]').getAttribute("data-estado")) === "cerrado", "lunes cerrado");
    check((await page.locator('.dia[data-fecha="2027-01-07"]').getAttribute("data-estado")) === "pasado", "ayer pasado");
    await context.close();
  });

  await seccion("hotel salida", async () => {
    const { context, page } = await abrir(browser, "hotel");
    const ayuda = () => page.locator("#paso-fecha .ayuda").innerText();
    await elegir(page, "suite-niebla"); await dia(page, "2027-01-20"); await dia(page, "2027-01-20");
    check(/Ahora toque el día de salida/.test(await ayuda()), "mismo día no crea salida");
    await dia(page, "2027-01-15");
    check(/Llegada el viernes.*15/.test(await ayuda()), "fecha anterior pasa a ser la llegada", await ayuda());
    await dia(page, "2027-01-18");
    check(/^3 noches/.test(await ayuda()), "3 noches", await ayuda());
    await elegir(page, "cata-cafe");
    check((await page.locator(".dia.elegido").count()) === 1, "pasar a experiencia limpia la salida");
    await context.close();
  });

  await seccion("hora vencida", async () => {
    const c = config("clinica");
    const { context, page, enviados } = await abrir(browser, "clinica");
    await completar(page, c, c.servicios[0], "2027-01-08");
    await page.clock.setFixedTime(new Date("2027-01-08T23:30:00Z"));
    await page.locator("a.enviar").click();
    await page.waitForTimeout(500);
    check(enviados.length === 0, "hora vencida no se envía", enviados.join());
    check(/ya no está disponible/.test(await page.locator(".aviso").innerText()), "aviso de hora vencida");
    await context.close();
  });

  await seccion("doble toque", async () => {
    const c = config("restaurante");
    const { context, page, enviados } = await abrir(browser, "restaurante");
    await completar(page, c, c.servicios[1]);
    await page.locator("a.enviar").dblclick();
    await page.waitForTimeout(300);
    await page.locator("a.enviar").click();
    await page.waitForTimeout(500);
    check(enviados.length === 1, "doble toque abre WhatsApp una sola vez", `${enviados.length}`);
    await page.waitForTimeout(1600);
    await page.locator("a.enviar").click();
    await page.waitForTimeout(500);
    check(enviados.length === 2, "se puede reenviar pasados 2 s", `${enviados.length}`);
    // Insistir durante el bloqueo no lo prolonga ni deja el botón muerto
    for (let i = 0; i < 6; i++) { await page.locator("a.enviar").click(); await page.waitForTimeout(350); }
    await page.waitForTimeout(500);
    check(enviados.length === 3 || enviados.length === 4, "tocando seguido vuelve a enviar", `${enviados.length}`);
    // Y tras un toque bloqueado se puede cambiar la solicitud y enviarla
    await page.waitForTimeout(1600);
    await page.locator("a.enviar").dblclick();
    await elegir(page, "trucha-lena");
    await page.locator(".dia.elegido").waitFor();
    if (!(await page.locator('.horas button[aria-pressed="true"]').count())) await page.locator(".horas button").first().click();
    await page.getByLabel("Nombre de quien reserva").fill("Otra persona");
    await page.waitForTimeout(1600);
    const antes = enviados.length;
    await page.locator("a.enviar").click();
    await page.waitForTimeout(500);
    const ultimo = texto(enviados.at(-1));
    check(enviados.length === antes + 1 && /Trucha/.test(ultimo) && /Otra persona/.test(ultimo), "tras el bloqueo se envía la solicitud cambiada", ultimo);
    await context.close();
  });

  // Marcas claras al clonar: el texto secundario sigue legible (mismas mezclas que .demo)
  await seccion("marca clara", async () => {
    for (const marca of ["#FFFFFF", "#F5E663", "#00FFFF", "#222222"]) {
      const { context, page } = await abrir(browser, "restaurante");
      await page.evaluate((m) => document.querySelector(".demo").style.setProperty("--marca", m), marca);
      await page.evaluate(() => document.querySelector(".demo").style.setProperty("--marca-tinta", "#333333"));
      await elegir(page, "mesa-barra");
      const m = await medir(page);
      const malos = m.contraste.filter((t) => /Dos puestos|Primero elija|Los días|Se abrirá|Entrada|Doce horas/.test(t));
      check(!malos.length, `contraste del texto gris con marca ${marca}`, JSON.stringify(malos));
      await context.close();
    }
  });

  // Talón fijo frente al contenido y con teclado (alto reducido)
  await seccion("talón", async () => {
    for (const slug of DEMOS) {
      const c = config(slug);
      for (const [width, height] of [[390, 844], [390, 420], [320, 340]]) {
        const { context, page } = await abrir(browser, slug, { width, height });
        await completar(page, c, c.servicios[0]);
        await page.evaluate(() => scrollTo({ top: 1e6, behavior: "instant" }));
        await page.waitForTimeout(200);
        const r = await page.evaluate(() => ({ ultimo: document.querySelector("#paso-datos .ayuda").getBoundingClientRect().bottom, talon: document.querySelector(".talon").getBoundingClientRect().top, alto: document.querySelector(".talon").offsetHeight }));
        check(r.ultimo <= r.talon + 1, `${slug} ${width}x${height} talón tapa el final`, JSON.stringify(r));
        await page.evaluate(() => { document.activeElement.blur(); scrollTo({ top: 0, behavior: "instant" }); });
        await page.getByLabel("Nombre de quien reserva").focus();
        await page.waitForTimeout(800);
        const tapado = await page.evaluate(() => { const i = document.querySelector(".campo input").getBoundingClientRect(); return i.bottom > document.querySelector(".talon").getBoundingClientRect().top || i.top < 0; });
        check(!tapado, `${slug} ${width}x${height} campo nombre tapado`, `talón ${r.alto}px`);
        await page.screenshot({ path: `${SHOTS}/${slug}-${width}x${height}-teclado.png` });
        notas.push(`${slug} ${width}x${height}: talón ${r.alto}px (${Math.round((100 * r.alto) / height)}% del alto)`);
        await context.close();
      }
    }
  });

  await seccion("teclado", async () => {
    const { context, page } = await abrir(browser, "restaurante");
    await page.keyboard.press("Tab");
    check(await page.evaluate(() => document.activeElement.name === "servicio"), "Tab llega a la carta");
    await page.keyboard.press("Space"); await page.keyboard.press("ArrowDown");
    check(await page.evaluate(() => document.querySelector("input[name=servicio]:checked")?.value === "mesa-celebracion"), "flechas cambian servicio");
    await page.locator('.dia[tabindex="0"]').focus();
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(100); await page.keyboard.press("Enter");
    check((await page.locator(".dia.elegido").getAttribute("data-fecha")) === "2027-01-09", "flechas + Enter eligen fecha");
    await page.keyboard.press("Tab");
    await page.screenshot({ path: `${SHOTS}/foco.png` });
    check(await page.evaluate(() => !!document.activeElement.closest(".horas")), "Tab pasa del calendario a las horas");
    await page.keyboard.press("Enter");
    check((await page.locator('.horas button[aria-pressed="true"]').count()) === 1, "Enter elige hora");
    await context.close();
  });

  await seccion("hotel rango alineado", async () => {
    const { page, context } = await abrir(browser, "hotel");
    await page.getByText("Suite Niebla").first().click();
    await page.locator("#paso-fecha").getByRole("button", { name: /siguiente/i }).click();
    const dia = (n) => page.locator(".dia", { hasText: new RegExp(`^${n}$`) }).first();
    await dia(12).click();
    await dia(15).click();
    const [a, b] = [await dia(12).boundingBox(), await dia(13).boundingBox()];
    check(await dia(13).evaluate((e) => e.classList.contains("rango")), "13 está dentro del rango");
    check(a.y === b.y && a.height === b.height, "los días del rango quedan alineados", JSON.stringify([a, b]));
    await context.close();
  });

  await seccion("404 y og:image", async () => {
    const page = await browser.newPage();
    check((await page.goto(`${BASE}/demo/no-existe`)).status() === 404, "slug inexistente = 404");
    for (const slug of DEMOS) {
      await page.goto(`${BASE}/demo/${slug}`);
      const og = await page.locator('meta[property="og:image"]').getAttribute("content");
      const res = await page.request.get(`${BASE}${new URL(og).pathname}${new URL(og).search}`);
      check(res.status() === 200 && res.headers()["content-type"] === "image/png", `${slug} og:image`, og);
      fs.writeFileSync(`${SHOTS}/${slug}-og.png`, await res.body());
    }
  });

  await browser.close();
  notas.forEach((n) => console.log("NOTA:", n));
  console.log(`E2E: ${ok} OK, ${fallos} fallos. Capturas: ${SHOTS}`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
