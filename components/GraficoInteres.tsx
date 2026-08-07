"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type PuntoInteres = {
  fecha: string;
  valor: number;
};

export default function GraficoInteres({ puntos }: { puntos: PuntoInteres[] }) {
  const gradienteId = useId().replace(/:/g, "");

  if (puntos.length < 2) return null;

  return (
    <div className="grafico-area">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={puntos}
          margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
        >
          <defs>
            <linearGradient id={gradienteId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--signal-up)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--signal-up)" stopOpacity={0} />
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
            minTickGap={28}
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
            content={<EtiquetaInteres />}
            cursor={{ stroke: "var(--signal-neutral)", strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="valor"
            stroke="var(--signal-up)"
            strokeWidth={2}
            fill={`url(#${gradienteId})`}
            animationDuration={800}
            dot={false}
            activeDot={{ r: 4, fill: "var(--signal-up)" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function EtiquetaInteres({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: PuntoInteres }[];
}) {
  if (!active || !payload?.length) return null;
  const punto = payload[0].payload;

  return (
    <div className="tooltip-grafico">
      <strong className="num">{punto.valor}</strong>
      <span> de interes</span>
      <div className="vacio">
        <span className="num">{formatearFecha(punto.fecha)}</span>
      </div>
    </div>
  );
}

function formatearFecha(fecha: string): string {
  const [, mes, dia] = fecha.split("-");
  return `${dia}/${mes}`;
}
