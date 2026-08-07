import Link from "next/link";
import { redirect } from "next/navigation";
import SignalDial from "@/components/SignalDial";
import { obtenerFilasDashboard, type FilaDashboard } from "@/lib/db";
import type { DesgloseGuardado } from "@/lib/scoring";

export const dynamic = "force-dynamic";

const MAX_COMPARAR = 4;

export default async function CompararPage({
  searchParams,
}: PageProps<"/comparar">) {
  const params = await searchParams;
  const crudo = Array.isArray(params.ids) ? params.ids[0] : params.ids;
  const ids = (crudo ?? "")
    .split(",")
    .map((parte) => Number(parte.trim()))
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, MAX_COMPARAR);

  if (ids.length < 2) redirect("/dashboard");

  const porId = new Map(
    obtenerFilasDashboard().map((fila) => [fila.id, fila] as const),
  );
  const productos = ids
    .map((id) => porId.get(id))
    .filter((fila): fila is FilaDashboard => Boolean(fila));

  if (productos.length < 2) redirect("/dashboard");

  const mejorId = productos.reduce((mejor, fila) => {
    if (fila.puntaje === null) return mejor;
    if (mejor === null || (porId.get(mejor)?.puntaje ?? -1) < fila.puntaje) {
      return fila.id;
    }
    return mejor;
  }, null as number | null);

  return (
    <main className="contenedor">
      <Link href="/dashboard" className="volver">
        ← Volver al dashboard
      </Link>

      <header className="encabezado">
        <h1>Comparar senales</h1>
        <p>
          Lectura lado a lado de{" "}
          <span className="num">{productos.length}</span> productos
          seleccionados. El mejor puntaje queda marcado.
        </p>
      </header>

      <section
        className={`comparar-grilla cols-${productos.length}`}
      >
        {productos.map((producto) => {
          const cobertura = leerCobertura(producto.desglose_json);
          const esMejor = producto.id === mejorId;

          return (
            <article
              key={producto.id}
              className={`comparar-card ${esMejor ? "mejor" : ""}`}
            >
              {esMejor && <span className="insignia aviso">Mejor senal</span>}

              <h2 className="comparar-nombre">{producto.nombre}</h2>
              <p className="vacio">
                {producto.categoria ?? "sin categoria"}
              </p>

              <div className="comparar-dial">
                {producto.puntaje === null ? (
                  <span className="vacio">sin puntaje</span>
                ) : (
                  <SignalDial value={producto.puntaje} size={88} />
                )}
              </div>

              <dl className="comparar-metricas">
                <div>
                  <dt>Tendencia</dt>
                  <dd>
                    {producto.direccion ? (
                      <span className={`insignia ${producto.direccion}`}>
                        {producto.direccion}{" "}
                        {(producto.cambio_pct ?? 0) > 0 ? "+" : ""}
                        <span className="num">{producto.cambio_pct ?? 0}%</span>
                      </span>
                    ) : (
                      <span className="vacio">sin datos</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Anuncios activos</dt>
                  <dd className="num">
                    {producto.cantidad_anuncios === null
                      ? "—"
                      : `${producto.cantidad_anuncios}`}
                  </dd>
                </div>
                <div>
                  <dt>Anuncio mas viejo</dt>
                  <dd className="num">
                    {producto.dias_corriendo_max === null
                      ? "—"
                      : `${producto.dias_corriendo_max} d`}
                  </dd>
                </div>
                <div>
                  <dt>Rubrica evaluada</dt>
                  <dd className="num">
                    {cobertura === null ? "—" : `${cobertura}%`}
                  </dd>
                </div>
              </dl>

              <Link href={`/productos/${producto.id}`} className="enlace">
                Ver detalle →
              </Link>
            </article>
          );
        })}
      </section>

      {ids.length > productos.length && (
        <div className="aviso-caja">
          Algunos IDs de la URL ya no existen en tu lista.
        </div>
      )}
    </main>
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
