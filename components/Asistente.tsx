"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { fechaCorta, fechaLarga, hora12 } from "@/lib/fechas";
import { ahoraEnZona, diasEntre, disponibilidad, sumarDias, type Ahora } from "@/lib/horarios";
import { construirMensaje, enlaceWhatsApp, limpiarNombre } from "@/lib/mensaje";
import { calcularTotal, etiquetaUnidad, formatearPrecio } from "@/lib/precios";
import { rangoPersonas, type Config } from "@/lib/schema";
import { Calendario, type EstadoDia } from "./Calendario";
import { Carta } from "./Carta";

const NOCHES_MAX = 30;

const TITULO_CARTA = {
  restaurante: "La carta",
  hotel: "Habitaciones y experiencias",
  clinica: "Tratamientos",
} as const;

export function Asistente({ config }: { config: Config }) {
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [fechaElegida, setFecha] = useState<string | null>(null);
  const [salidaElegida, setSalida] = useState<string | null>(null);
  const [horaElegida, setHora] = useState<number | null>(null);
  const [personasElegidas, setPersonas] = useState(2);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState("");
  const ultimoEnvio = useRef(-Infinity);
  // La hora actual solo se conoce en el navegador: así no queda fijada en el build.
  const [ahora, setAhora] = useState<Ahora | null>(null);

  useEffect(() => {
    const actualizar = () => setAhora(ahoraEnZona(config.zona_horaria));
    actualizar();
    const reloj = setInterval(actualizar, 30_000);
    return () => clearInterval(reloj);
  }, [config.zona_horaria]);

  const servicio = config.servicios.find((s) => s.id === servicioId) ?? null;
  const estadia = servicio?.unidad === "noche";
  const conPersonas = config.nicho !== "clinica";
  const rango = rangoPersonas(config, servicio);
  const personas = Math.min(Math.max(personasElegidas, rango.min), rango.max);

  // Lo elegido solo cuenta mientras siga siendo válido.
  const dia = ahora && fechaElegida ? disponibilidad(config, servicio, fechaElegida, ahora) : null;
  const fecha = dia && dia.turnos.length > 0 ? fechaElegida : null;
  const turnos = dia?.turnos ?? [];
  const hora = fecha && turnos.some((t) => t.minutos === horaElegida) ? horaElegida : null;
  const salida = estadia && fecha && salidaElegida && salidaElegida > fecha ? salidaElegida : null;
  const noches = fecha && salida ? diasEntre(fecha, salida) : 0;
  const total = servicio ? calcularTotal(servicio, { personas, noches }) : null;

  const falta: { texto: string; ancla: string }[] = [];
  if (!servicio) falta.push({ texto: "elegir un servicio", ancla: "paso-servicio" });
  if (!fecha) falta.push({ texto: estadia ? "elegir la llegada" : "elegir la fecha", ancla: "paso-fecha" });
  if (estadia && !salida) falta.push({ texto: "elegir la salida", ancla: "paso-fecha" });
  if (hora === null) falta.push({ texto: estadia ? "elegir la hora de llegada" : "elegir la hora", ancla: "paso-hora" });
  if (!limpiarNombre(nombre)) falta.push({ texto: "escribir su nombre", ancla: "paso-datos" });

  const enlace =
    servicio && fecha && hora !== null && falta.length === 0
      ? enlaceWhatsApp(
          config.numero_whatsapp,
          construirMensaje(config, { servicio, fecha, hora, salida, personas, nombre }),
        )
      : null;

  function elegirServicio(id: string) {
    const nuevo = config.servicios.find((s) => s.id === id)!;
    setServicioId(id);
    setAviso("");
    if (nuevo.unidad !== "noche") setSalida(null);
    if (!ahora || !fechaElegida) return;
    const { turnos: nuevos } = disponibilidad(config, nuevo, fechaElegida, ahora);
    if (nuevos.length === 0) {
      setFecha(null);
      setSalida(null);
      setHora(null);
      setAviso(`El ${fechaLarga(fechaElegida)} no está disponible para ${nuevo.nombre}. Elija otra fecha.`);
      return;
    }
    if (horaElegida !== null && !nuevos.some((t) => t.minutos === horaElegida)) {
      setHora(null);
      setAviso(`Esa hora no está disponible para ${nuevo.nombre}. Elija otra.`);
    }
  }

  // De madrugada, el calendario empieza en ayer si esa noche aún admite reservas.
  function primerDia(a: Ahora): string {
    const ayer = sumarDias(a.fecha, -1);
    return disponibilidad(config, servicio, ayer, a).turnos.length ? ayer : a.fecha;
  }

  function esSalidaPosible(f: string): boolean {
    return estadia && !!fecha && !salida && f > fecha && diasEntre(fecha, f) <= NOCHES_MAX;
  }

  function estadoDia(f: string): EstadoDia {
    if (!ahora) return "pasado";
    if (esSalidaPosible(f) || (f === salida && f !== fecha)) return "libre";
    return disponibilidad(config, servicio, f, ahora).motivo ?? "libre";
  }

  function elegirFecha(f: string) {
    setAviso("");
    if (esSalidaPosible(f)) {
      setSalida(f);
      return;
    }
    if (!ahora) return;
    const nuevos = disponibilidad(config, servicio, f, ahora).turnos;
    if (nuevos.length === 0) return;
    setFecha(f);
    setSalida(null);
    if (!nuevos.some((t) => t.minutos === horaElegida)) setHora(null);
  }

  function irA(ancla: string) {
    const destino = document.getElementById(ancla);
    destino?.scrollIntoView({ block: "start" });
    destino?.querySelector<HTMLElement>("input, [tabindex='0'], button")?.focus({ preventScroll: true });
  }

  function alEnviar(e: MouseEvent<HTMLAnchorElement>) {
    // Un doble toque no debe abrir dos conversaciones.
    if (e.detail > 1 || e.timeStamp - ultimoEnvio.current < 1500) {
      e.preventDefault();
      return;
    }
    // Se revalida al momento de enviar, por si la hora ya pasó.
    const instante = ahoraEnZona(config.zona_horaria);
    const vigente =
      fecha && disponibilidad(config, servicio, fecha, instante).turnos.some((t) => t.minutos === hora);
    if (!vigente) {
      e.preventDefault();
      setAhora(instante);
      setHora(null);
      setAviso("Esa hora ya no está disponible. Elija otra.");
      irA("paso-hora");
      return;
    }
    ultimoEnvio.current = e.timeStamp;
  }

  const resumen = [
    fecha && (salida ? `${fechaCorta(fecha)} a ${fechaCorta(salida)}` : fechaCorta(fecha)),
    hora !== null && hora12(hora),
    servicio && conPersonas && `${personas} ${personas === 1 ? "persona" : "personas"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="ancho">
        <section id="paso-servicio" aria-labelledby="t-servicio">
          <h2 id="t-servicio">{TITULO_CARTA[config.nicho]}</h2>
          <div role="radiogroup" aria-labelledby="t-servicio">
            <Carta config={config} elegido={servicioId} onElegir={elegirServicio} />
          </div>
        </section>

        <section id="paso-fecha" aria-labelledby="t-fecha">
          <h2 id="t-fecha">{estadia ? "Llegada y salida" : "Fecha"}</h2>
          {estadia && (
            <p className="ayuda" aria-live="polite">
              {!fecha
                ? "Toque el día de llegada."
                : !salida
                  ? `Llegada el ${fechaLarga(fecha)}. Ahora toque el día de salida.`
                  : `${noches} ${noches === 1 ? "noche" : "noches"}. Para cambiar, toque otro día de llegada.`}
            </p>
          )}
          {ahora ? (
            <Calendario
              hoy={primerDia(ahora)}
              maximo={sumarDias(ahora.fecha, config.reserva.dias_max + (estadia ? NOCHES_MAX : 0))}
              inicio={fecha}
              fin={salida}
              estado={estadoDia}
              onElegir={elegirFecha}
            />
          ) : (
            <p className="vacio">Cargando fechas disponibles…</p>
          )}
        </section>

        <section id="paso-hora" aria-labelledby="t-hora">
          <h2 id="t-hora">{estadia ? "Hora de llegada" : "Hora"}</h2>
          {!fecha ? (
            <p className="vacio">Primero elija la fecha para ver las horas.</p>
          ) : (
            <div className="horas" role="group" aria-labelledby="t-hora">
              {turnos.map((t) => (
                <button
                  type="button"
                  key={t.minutos}
                  aria-pressed={hora === t.minutos}
                  onClick={() => {
                    setHora(t.minutos);
                    setAviso("");
                  }}
                >
                  {hora12(t.minutos)}
                  {t.madrugada && <small>madrugada</small>}
                </button>
              ))}
            </div>
          )}
        </section>

        <section id="paso-datos" aria-labelledby="t-datos">
          <h2 id="t-datos">Sus datos</h2>
          {conPersonas && (
            <div className="contador" role="group" aria-labelledby="t-personas">
              <span id="t-personas">{estadia ? "Huéspedes" : "Personas"}</span>
              <button type="button" aria-label="Quitar una persona" disabled={personas <= rango.min} onClick={() => setPersonas(personas - 1)}>
                −
              </button>
              <output aria-live="polite">{personas}</output>
              <button type="button" aria-label="Agregar una persona" disabled={personas >= rango.max} onClick={() => setPersonas(personas + 1)}>
                +
              </button>
            </div>
          )}
          {conPersonas && (servicio?.personas_min || servicio?.personas_max) && (
            <p className="rango-personas">
              {rango.min === rango.max
                ? `Para ${rango.max} ${rango.max === 1 ? "persona" : "personas"}.`
                : `De ${rango.min} a ${rango.max} personas.`}
            </p>
          )}
          <label className="campo">
            <span>Nombre de quien reserva</span>
            <input type="text" autoComplete="name" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </label>
          <p className="ayuda">
            Se abrirá WhatsApp con la solicitud lista para enviar. {config.nombre} confirma la disponibilidad por ese chat.
            {config.demo && " Esta es una demostración: no genera una reserva real."}
          </p>
        </section>
      </div>

      <aside className="talon" aria-label="Resumen de la reserva">
        <div className="ancho">
          <p className="aviso" role="alert">{aviso}</p>
          {servicio && (
            <div className="talon-fila">
              <p className="talon-texto">
                <strong>{servicio.nombre}</strong>
                <span>{resumen}</span>
              </p>
              <p className="talon-total">
                <strong>{formatearPrecio(total ?? servicio.precio, config.moneda)}</strong>
                <span>{total !== null ? "estimado" : servicio.precio ? etiquetaUnidad(servicio.unidad) : ""}</span>
              </p>
            </div>
          )}
          {enlace ? (
            <a className="enviar" href={enlace} target="_blank" rel="noopener noreferrer" onClick={alEnviar}>
              Reservar por WhatsApp
            </a>
          ) : (
            <button type="button" className="enviar" onClick={() => irA(falta[0]!.ancla)}>
              Falta {falta[0]?.texto}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
