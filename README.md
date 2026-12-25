# Asistente de reservas por WhatsApp

Microapp móvil (Next.js) con carta o catálogo, calendario y un botón que abre WhatsApp con la solicitud
ya redactada. Sirve para restaurantes, hoteles boutique y clínicas estéticas. Cada cliente es un archivo
`configs/<slug>.json`.

> **ANTES DE ENVIAR UNA DEMO:** las demos traen `numero_whatsapp: "573000000000"`, que es un número de
> relleno. Cámbielo por un número propio (o el del cliente) en cada `configs/*.json` y vuelva a desplegar.
> Con el número de relleno, el botón no le llega a nadie que usted controle.

## Uso local

Requiere Node 20.9 o superior.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run typecheck
npm test
npm run build && npm start
```

Rutas: `/` (índice), `/demo/restaurante`, `/demo/hotel`, `/demo/clinica`.

## Clonar para un cliente

1. Copie el JSON más parecido a `configs/<slug>.json`. El nombre del archivo es la ruta `/demo/<slug>`
   (minúsculas, números y guiones).
2. Ponga el logo en `public/logos/` y apunte `logo_url` a `/logos/archivo.svg` (o use una URL `https`).
   Se muestra sobre una placa blanca; admite logos cuadrados o apaisados.
3. Cambie nombre, color, número, horarios y servicios.
4. `npm run build`. Si algo está mal, el build falla e indica archivo y campo.

No hay que tocar código. En producción la ruta nueva aparece al volver a desplegar.

## Campos

La definición exacta está en `lib/schema.ts`. Las claves desconocidas son un error.

| Campo | Obligatorio | Notas |
| --- | --- | --- |
| `nombre`, `nicho` | sí | `restaurante`, `hotel` o `clinica` |
| `color_primario` | sí | `#RRGGBB`; el color del texto encima se calcula solo |
| `logo_url` | sí | `/logos/...` o `https://...` |
| `numero_whatsapp` | sí | solo dígitos con indicativo, sin `+` |
| `horarios` | sí | `lunes` a `domingo` (sin tildes), listas de `{ "abre", "cierra" }`; `[]` es cerrado; `cierra` menor que `abre` cruza la medianoche |
| `servicios[]` | sí | `id`, `nombre`, `descripcion`, `precio` (entero; `0` sin costo; `null` a consultar) |
| `servicios[].unidad` | no | `reserva`, `persona`, `noche` (solo hotel), `sesion`, `trayecto` |
| `servicios[].horarios` | no | misma forma que `horarios`; reemplaza al general para ese servicio |
| `servicios[].personas_min`, `personas_max` | no | enteros; `min <= max` y sin superar `reserva.personas_max`; no en clínicas |
| `servicios[].categoria`, `duracion_min` | no | con duración, el último turno termina antes del cierre |
| `eslogan`, `ciudad`, `direccion` | no | cabecera |
| `moneda`, `zona_horaria` | no | `COP`, `America/Bogota` |
| `demo` | no | muestra "Demostración" y lo dice en el mensaje |
| `reserva` | no | `intervalo_min` 30, `anticipacion_min` 60, `dias_max` 60, `personas_max` 12 |

El flujo depende del servicio: `noche` pide llegada, salida, hora de llegada y huéspedes, y calcula el total
por noches (una habitación). Las demás unidades piden fecha y hora, y personas salvo en clínicas.

## Alcance

- No consulta disponibilidad real ni guarda datos: el negocio confirma por WhatsApp.
- No maneja festivos ni fechas especiales.
- Las páginas van con `noindex`.
- La app no pide datos de salud.

## Vista previa al compartir

Cada demo genera en el build una imagen de 1200×630 (`og:image`) con el color, el nombre y el eslogan.
WhatsApp necesita una URL absoluta y pública. Se toma, en este orden, de `NEXT_PUBLIC_SITE_URL`
(p. ej. `https://reservas.midominio.com`), de `VERCEL_PROJECT_PRODUCTION_URL` (la pone Vercel) o de
`http://localhost:3000`. Se lee al hacer el build: si cambia, vuelva a desplegar.

WhatsApp guarda la vista previa en caché; pruebe el enlace antes de enviarlo. Las páginas llevan
`noindex`, sin `robots.txt` que bloquee a quien genera la vista previa.

## Despliegue

En Vercel: importe el repositorio; detecta Next.js sin configuración adicional. Defina
`NEXT_PUBLIC_SITE_URL` si usa un dominio propio. La protección de despliegues de Vercel debe estar
desactivada para la URL que se comparta, o ni el cliente ni la vista previa podrán abrirla.
En otro servidor: `npm ci && npm run build && npm start` (puerto con `PORT`).
