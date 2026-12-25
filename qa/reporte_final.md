# Reporte final de QA

**Veredicto: APROBADO.** Pasada completa sobre la versión final, con instalación limpia en una copia del
repositorio. Las demos se pueden mostrar; **antes de enviarlas hay que cambiar el número de WhatsApp.**

> Los 3 `configs/*.json` traen `numero_whatsapp: "573000000000"`, un número de relleno. Con él, el botón
> no le llega a nadie que usted controle. Ponga el número real y vuelva a desplegar.

## Pruebas ejecutadas

| Prueba | Resultado |
| --- | --- |
| `npm ci` limpio, `npm run typecheck`, `npm run build` | sin errores; 0 vulnerabilidades; sin `any` ni `@ts-ignore` en la app |
| `npm test` (`qa/unidad.test.ts`) | 24 de 24 |
| `node qa/e2e.cjs` (Chromium, sobre `npm start`) | 250 de 250 |
| Rutas | 3 demos y sus imágenes `og:image` correctas; ruta inexistente = 404 |
| WhatsApp, todos los servicios de las 3 demos (clic interceptado) | número, tildes, `& # + %`, emoji, saltos de línea y fechas correctos; igual con el navegador en Bogotá, Tokio y Honolulu |
| Reglas de reserva | días cerrados, horas pasadas o vencidas, horarios por servicio, duración, medianoche con fecha real, salida después de llegada, límites de personas, cambio de servicio que limpia fecha u hora |
| Doble toque | abre una sola conversación; después se puede reenviar o cambiar la solicitud |
| Móvil 390 px (capturas revisadas) | sin scroll horizontal, táctiles de 44 px o más, el talón no tapa el final ni el campo de nombre con alto reducido (simula el teclado) |
| Accesibilidad | contraste AA en las demos y en el texto gris con marcas claras; flujo por teclado; consola limpia |
| Configuración inválida (JSON roto, campo, tipo, nicho, logo, clave desconocida) | el build falla e indica el archivo y la causa |
| Clonación (JSON temporal) | crea la ruta sin tocar código, con nombre largo, color claro y cruce de medianoche |
| Los 6 mensajes de `leads/mensajes_apertura.md` | aprobados: 3 o 4 líneas, 206 a 242 caracteres antes de rellenar los corchetes, sin cifras ni urgencia inventadas |

## Fallos encontrados y corregidos

| Fallo | Responsable |
| --- | --- |
| Turno de la madrugada no reservable pasada la medianoche | Arquitecto |
| Un emoji cortado en el nombre podía romper el enlace | Arquitecto |
| El mensaje de hotel repetía "Habitación: Habitación…" | Arquitecto |
| Un doble toque abría dos conversaciones | Arquitecto |
| Texto gris poco legible con colores de marca claros | Arquitecto |
| Días del rango de noches desalineados en el calendario (lo detectó el líder tras la auditoría) | Líder |
| Desayuno y caminata ofrecidos a horas absurdas | Prospector |
| Faltaba indicar el cambio de número antes de enviar | Prospector |
| La variante de restaurante era genérica | Prospector |

## Observaciones (no bloquean)

- A 320 px las celdas del calendario miden 41,7 px de ancho; en pantallas muy bajas el talón ocupa cerca de
  la mitad del alto.
- Con colores de marca muy claros, la selección y los bordes se distinguen poco: revise cada clon.
- Negocios y precios de las demos son ficticios e ilustrativos (`demo: true`).

## No probado

- Teléfonos iOS y Android reales, Safari, Firefox y lector de pantalla.
- La aplicación de WhatsApp real y el envío efectivo del mensaje.
- El despliegue en Vercel y la vista previa del enlace dentro de WhatsApp.
- Que los nombres ficticios no coincidan con negocios reales.

## Despliegue en producción (Vercel)

1. Cambie `numero_whatsapp` en los 3 JSON y ejecute `npm run build`.
2. Suba los cambios a GitHub, elija "Add New Project" en Vercel e importe el repositorio. Detecta Next.js.
3. Defina `NEXT_PUBLIC_SITE_URL` (con `https://`) si usa dominio propio; sirve para la vista previa del
   enlace. Sin ella se usa el dominio de producción de Vercel. Vuelva a desplegar tras cambiarla.
4. Desactive la protección de despliegues para la URL que vaya a compartir.
5. En el celular, abra las 3 rutas, haga una reserva de prueba y confirme que llega al número correcto.
6. Pegue un enlace en un chat de WhatsApp y revise la vista previa.

## Repetir las pruebas

```bash
npm ci && npm run typecheck && npm test && npm run build
npm start -- -p 3100        # en otra terminal
node qa/e2e.cjs             # requiere Playwright y Chromium instalados
```

`qa/unidad.test.ts` valida el formato del número, así que sigue pasando al poner el número real.
