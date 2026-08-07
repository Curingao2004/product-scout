"use client";

import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PuntoHistorial } from "@/lib/db";

const RANGOS = [
  { id: "7", etiqueta: "7 dias", dias: 7 },
  { id: "30", etiqueta: "30 dias", dias: 30 },
  { id: "todo", etiqueta: "Todo", dias: null },
] as const;

type RangoId = (typeof RANGOS)[number]["id"];

export default function GraficoPuntajes({
  historial,
}: {
  historial: PuntoHistorial[];
}) {
  const [rango, setRango] = useState<RangoId>("30");
  const gradienteId = useId().replace(/:/g, "");

  const puntos = useMemo(() => {
    const dias = RANGOS.find((opcion) => opcion.id === rango)?.dias ?? null;
    if (dias === null) return historial;

    const desde = new Date();
    desde.setDate(desde.getDate() - dias);
    const limite = desde.toISOString().slice(0, 10);

    return historial.filter((punto) => punto.fecha >= limite);
  }, [historial, rango]);

  return (
    <section className="panel">
      <div className="panel-cabecera">
        <div>
          <h2 className="panel-titulo">Evolucion del puntaje</h2>
          <p className="vacio panel-nota">
            Promedio de todos los productos con puntaje, por dia.
          </p>
        </div>

        <div className="segmentado" role="group" aria-label="Rango de fechas">
          {RANGOS.map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              className={rango === opcion.id ? "activo" : ""}
              onClick={() => setRango(opcion.id)}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>
      </div>

      {puntos.length === 0 ? (
        <p className="vacio panel-vacio">
          Todavia no hay puntajes en este rango. Recalcula los puntajes para
          empezar la serie.
        </p>
      ) : (
        <>
          <div className="grafico-area">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={puntos}
                margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
              >
                <defs>
                  <linearGradient id={gradienteId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--signal-strong)"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--signal-strong)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="fecha"
                  tickFormatter={formatearFecha}
                  tick={{
                    fontSize: 12,
                    fill: "var(--ink-muted)",
                    fontFamily: "var(--font-mono)",
                  }}
                  stroke="var(--border)"
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{
                    fontSize: 12,
                    fill: "var(--ink-muted)",
                    fontFamily: "var(--font-mono)",
                  }}
                  stroke="var(--border)"
                  tickLine={false}
                />
                <Tooltip
                  content={<EtiquetaPuntaje />}
                  cursor={{ stroke: "var(--signal-neutral)", strokeWidth: 1 }}
                />
                <Area
                  type="monotone"
                  dataKey="promedio"
                  stroke="var(--signal-strong)"
                  strokeWidth={2}
                  fill={`url(#${gradienteId})`}
                  animationDuration={800}
                  dot={{ r: 3, fill: "var(--signal-strong)", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {puntos.length === 1 && (
            <p className="vacio panel-nota">
              Hay un solo dia medido, por eso se ve un punto suelto. La curva
              aparece cuando recalcules los puntajes en otro dia.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function EtiquetaPuntaje({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: PuntoHistorial }[];
}) {
  if (!active || !payload?.length) return null;
  const punto = payload[0].payload;

  return (
    <div className="tooltip-grafico">
      <strong className="num">{punto.promedio}</strong>
      <span> de promedio</span>
      <div className="vacio">
        <span className="num">{formatearFecha(punto.fecha)}</span> ·{" "}
        <span className="num">{punto.productos}</span> productos
      </div>
    </div>
  );
}

function formatearFecha(fecha: string): string {
  const [, mes, dia] = fecha.split("-");
  return `${dia}/${mes}`;
}
