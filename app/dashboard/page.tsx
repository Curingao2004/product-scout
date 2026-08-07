import Link from "next/link";
import { obtenerFilasDashboard, type FilaDashboard } from "@/lib/db";
import type { DesgloseGuardado } from "@/lib/scoring";
import DialSenal from "../dial-senal";
import TablaProductos from "../tabla-productos";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const filas = obtenerFilasDashboard();
  const conPuntaje = filas.filter((fila) => fila.puntaje !== null);
  const cobertura = leerCobertura(conPuntaje[0]?.desglose_json ?? null);

  const promedio =
    conPuntaje.length === 0
      ? null
      : conPuntaje.reduce((suma, fila) => suma + (fila.puntaje ?? 0), 0) /
        conPuntaje.length;

  const mejor = conPuntaje.reduce<FilaDashboard | null>(
    (top, fila) => (top === null || (fila.puntaje ?? 0) > (top.puntaje ?? 0) ? fila : top),
    null,
  );

  const subiendo = filas.filter((fila) => fila.direccion === "subiendo").length;
  const bajando = filas.filter((fila) => fila.direccion === "bajando").length;

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Dashboard</h1>
        <p>
          Productos de dropshipping ordenados por puntaje. Clic en un producto
          para ver el desglose.
        </p>
      </header>

      <section className="resumen">
        <div className="tarjeta">
          <div className="etiqueta">Productos analizados</div>
          <div className="valor">{filas.length}</div>
          <div className="tarjeta-nota">
            {conPuntaje.length} con puntaje calculado
          </div>
        </div>

        <div className="tarjeta">
          <div className="etiqueta">Puntaje promedio</div>
          <div className="tarjeta-cuerpo">
            <DialSenal valor={promedio === null ? null : Math.round(promedio * 10) / 10} />
            <div className="tarjeta-nota">
              {cobertura === null
                ? "sin datos suficientes"
                : `sobre el ${cobertura}% de la rubrica`}
            </div>
          </div>
        </div>

        <div className="tarjeta">
          <div className="etiqueta">Mejor producto</div>
          {mejor === null ? (
            <div className="tarjeta-cuerpo">
              <DialSenal valor={null} />
              <div className="tarjeta-nota">todavia sin puntajes</div>
            </div>
          ) : (
            <div className="tarjeta-cuerpo">
              <DialSenal valor={mejor.puntaje} />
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
                {subiendo} subiendo · {bajando} bajando
              </div>
              <div className="tarjeta-nota">segun la ultima recoleccion</div>
            </div>
          </div>
        </div>
      </section>

      {conPuntaje.length === 0 && (
        <div className="aviso-caja">
          Todavia no hay puntajes. Corre <code>npm run trends</code> para
          recolectar demanda y despues <code>npm run score</code> para
          calcularlos.
        </div>
      )}

      {cobertura !== null && cobertura < 100 && (
        <div className="aviso-caja">
          El puntaje automatico cubre el {cobertura}% del peso de tu rubrica. El
          resto de los criterios (margen, calidad, proveedores) no se puede
          medir con estas fuentes y hay que revisarlo a mano.
        </div>
      )}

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
