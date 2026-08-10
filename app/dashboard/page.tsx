import Link from "next/link";
import CountUp from "@/components/CountUp";
import Onboarding from "@/components/Onboarding";
import PasosSenales from "@/components/PasosSenales";
import SignalDial from "@/components/SignalDial";
import {
  obtenerFilasDashboard,
  obtenerHistorialPuntajes,
  type FilaDashboard,
} from "@/lib/db";
import type { DesgloseGuardado } from "@/lib/scoring";
import GraficoPuntajes from "../grafico-puntajes";
import TablaProductos from "../tabla-productos";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const filas = obtenerFilasDashboard();
  const activos = filas.filter((fila) => fila.activo !== 0);
  const historial = obtenerHistorialPuntajes(null);
  const conPuntaje = activos.filter((fila) => fila.puntaje !== null);
  const cobertura = leerCobertura(conPuntaje[0]?.desglose_json ?? null);

  const promedio =
    conPuntaje.length === 0
      ? null
      : conPuntaje.reduce((suma, fila) => suma + (fila.puntaje ?? 0), 0) /
        conPuntaje.length;

  const mejor = conPuntaje.reduce<FilaDashboard | null>(
    (top, fila) =>
      top === null || (fila.puntaje ?? 0) > (top.puntaje ?? 0) ? fila : top,
    null,
  );

  const subiendo = activos.filter((fila) => fila.direccion === "subiendo").length;
  const bajando = activos.filter((fila) => fila.direccion === "bajando").length;

  return (
    <main className="contenedor">
      <Onboarding />

      <header className="encabezado">
        <h1>Dashboard</h1>
        <p>
          Bandeja de decisiones: top oportunidades, lo que sube, lo que hay que
          revisar y lo descartado.
        </p>
      </header>

      <section className="resumen">
        <div className="tarjeta">
          <div className="etiqueta">Productos analizados</div>
          <div className="valor">
            <CountUp valor={activos.length} />
          </div>
          <div className="tarjeta-nota">
            <CountUp valor={conPuntaje.length} /> con puntaje calculado
          </div>
        </div>

        <div className="tarjeta">
          <div className="etiqueta">Puntaje promedio</div>
          <div className="tarjeta-cuerpo">
            {promedio === null ? (
              <span className="vacio">—</span>
            ) : (
              <SignalDial value={Math.round(promedio * 10) / 10} size={56} />
            )}
            <div className="tarjeta-nota">
              {cobertura === null ? (
                "sin datos suficientes"
              ) : (
                <>
                  sobre el <span className="num">{cobertura}%</span> de la
                  rubrica
                </>
              )}
            </div>
          </div>
        </div>

        <div className="tarjeta">
          <div className="etiqueta">Mejor producto</div>
          {mejor === null || mejor.puntaje === null ? (
            <div className="tarjeta-cuerpo">
              <span className="vacio">—</span>
              <div className="tarjeta-nota">todavia sin puntajes</div>
            </div>
          ) : (
            <div className="tarjeta-cuerpo">
              <SignalDial value={mejor.puntaje} size={56} />
              <Link href={`/productos/${mejor.id}`} className="tarjeta-titulo">
                {mejor.nombre}
              </Link>
            </div>
          )}
        </div>

        <div className="tarjeta">
          <div className="etiqueta">Tendencia general</div>
          <div className="tarjeta-cuerpo">
            <FlechaTendencia subiendo={subiendo} bajando={bajando} />
            <div>
              <div className="tarjeta-titulo">
                <CountUp valor={subiendo} /> subiendo ·{" "}
                <CountUp valor={bajando} /> bajando
              </div>
              <div className="tarjeta-nota">segun la ultima recoleccion</div>
            </div>
          </div>
        </div>
      </section>

      <PasosSenales
        filas={filas}
        metaConfigurada={Boolean(process.env.META_ACCESS_TOKEN?.trim())}
      />

      {cobertura !== null && cobertura < 100 && conPuntaje.length > 0 && (
        <div className="aviso-caja">
          El puntaje automatico cubre el{" "}
          <span className="num">{cobertura}%</span> del peso de tu rubrica. El
          resto de los criterios (margen, calidad, proveedores) no se puede
          medir con estas fuentes y hay que revisarlo a mano.
        </div>
      )}

      <GraficoPuntajes historial={historial} />

      <TablaProductos filas={filas} />
    </main>
  );
}

function FlechaTendencia({
  subiendo,
  bajando,
}: {
  subiendo: number;
  bajando: number;
}) {
  const estado =
    subiendo > bajando ? "subiendo" : bajando > subiendo ? "bajando" : "estable";

  return (
    <span className={`flecha flecha-${estado}`} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        {estado === "estable" ? (
          <line x1="4" y1="12" x2="20" y2="12" />
        ) : (
          <>
            <line x1="12" y1="20" x2="12" y2="4" />
            <polyline points="5 11 12 4 19 11" />
          </>
        )}
      </svg>
    </span>
  );
}

function leerCobertura(desgloseJson: string | null): number | null {
  if (!desgloseJson) return null;

  try {
    return (JSON.parse(desgloseJson) as DesgloseGuardado).cobertura ?? null;
  } catch {
    return null;
  }
}
