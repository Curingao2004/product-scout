import Link from "next/link";
import type { AnalisisHistorial } from "@/lib/db";
import { buscarMercado } from "@/lib/mercados";

export default function HistorialAnalisis({
  historial,
}: {
  historial: AnalisisHistorial[];
}) {
  if (historial.length === 0) return null;

  return (
    <section className="panel historial-analisis">
      <div className="panel-cabecera">
        <div>
          <h2 className="panel-titulo">Historial</h2>
          <p className="vacio panel-nota">
            Analisis ya guardados. Abrirlos no gasta API.
          </p>
        </div>
      </div>

      <ul className="historial-lista">
        {historial.map((fila) => {
          const mercado = buscarMercado(fila.mercado);
          return (
            <li key={fila.id}>
              <Link
                href={`/analizar?analisis=${fila.id}`}
                className="historial-item card-hover"
              >
                <div>
                  <strong>{fila.nombre}</strong>
                  <p className="vacio">
                    {mercado.etiqueta} ·{" "}
                    <span className="num">{formatearFecha(fila.fecha)}</span>
                  </p>
                </div>
                <span className="historial-abrir">Abrir →</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function formatearFecha(fecha: string): string {
  const [dia, hora] = fecha.split(" ");
  if (!dia) return fecha;
  const [, mes, d] = dia.split("-");
  return hora ? `${d}/${mes} ${hora.slice(0, 5)}` : `${d}/${mes}`;
}
