import Link from "next/link";
import { notFound } from "next/navigation";
import GraficoInteres from "@/components/GraficoInteres";
import SemaforoConfianza, {
  calcularConfianza,
} from "@/components/SemaforoConfianza";
import SignalDial from "@/components/SignalDial";
import { getDb, type Producto, type Puntaje, type Senal } from "@/lib/db";
import type { DesgloseGuardado } from "@/lib/scoring";

export const dynamic = "force-dynamic";

/** Senales que se muestran aparte o que son demasiado largas para la grilla. */
const SENALES_OCULTAS = new Set(["serie_12m", "ejemplos"]);

const ETIQUETAS_FUENTE: Record<string, string> = {
  google_trends: "Demanda (Google Trends)",
  meta_ads: "Competencia (Meta Ad Library)",
};

export default async function ProductoPage({
  params,
}: PageProps<"/productos/[id]">) {
  const { id } = await params;
  const db = getDb();

  const producto = db.prepare("SELECT * FROM productos WHERE id = ?").get(id) as
    | Producto
    | undefined;

  if (!producto) notFound();

  const senales = db
    .prepare("SELECT * FROM senales WHERE producto_id = ? ORDER BY fecha DESC")
    .all(id) as Senal[];

  const puntaje = db
    .prepare(
      "SELECT * FROM puntajes WHERE producto_id = ? ORDER BY fecha_calculo DESC, id DESC LIMIT 1",
    )
    .get(id) as Puntaje | undefined;

  const desglose = leerDesglose(puntaje?.desglose_json ?? null);
  const serie = leerSerie(senales);
  const fuentes = [...new Set(senales.map((senal) => senal.fuente))];
  const confianza = calcularConfianza({
    tieneTrends: fuentes.includes("google_trends"),
    tieneMeta: fuentes.includes("meta_ads"),
    volumenBajo: tieneVolumenBajo(senales),
    tienePuntaje: Boolean(puntaje),
    cobertura: desglose?.cobertura ?? null,
  });

  return (
    <main className="contenedor">
      <Link href="/dashboard" className="volver">
        ← Volver al listado
      </Link>

      <header className="encabezado encabezado-producto" style={{ marginTop: 12 }}>
        <div className="producto-cabecera-izq">
          {/*
            Placeholder de imagen del producto. Todavia no conectamos ninguna
            fuente (Google Shopping, AliExpress, etc.) a proposito -- queda el
            slot visual armado para cuando se defina de donde sacarla.
            TODO: reemplazar por <img src={producto.imagen_url} ... /> una vez
            que exista una columna/fuente de imagen para el producto.
          */}
          <div className="producto-imagen" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="producto-imagen-icono">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="M21 15l-5-5-9 9" />
            </svg>
          </div>
          <div>
            <h1>{producto.nombre}</h1>
            <p>
              {producto.categoria ?? "sin categoria"}
              {desglose ? (
                <>
                  {" "}
                  · rubrica evaluada{" "}
                  <span className="num">{desglose.cobertura}%</span>
                </>
              ) : null}
            </p>
          </div>
        </div>
        {puntaje ? (
          <SignalDial value={puntaje.puntaje} size={88} />
        ) : (
          <span className="vacio">sin puntaje</span>
        )}
      </header>

      <SemaforoConfianza confianza={confianza} />

      {(!puntaje || senales.length === 0 || !fuentes.includes("meta_ads")) && (
        <section className="pasos-senales pasos-compacto panel">
          <h2 className="panel-titulo">Que falta en esta ficha</h2>
          <ol className="pasos-lista">
            <li
              className={`paso-item ${fuentes.includes("google_trends") ? "hecho" : "siguiente"}`}
            >
              <span className="paso-numero num" aria-hidden="true">
                {fuentes.includes("google_trends") ? "✓" : "1"}
              </span>
              <div className="paso-cuerpo">
                <strong>Google Trends</strong>
                <p className="vacio">
                  {fuentes.includes("google_trends")
                    ? "Demanda cargada."
                    : "Corre npm run trends para este producto."}
                </p>
                {!fuentes.includes("google_trends") && (
                  <code className="paso-comando">npm run trends</code>
                )}
              </div>
            </li>
            <li
              className={`paso-item ${fuentes.includes("meta_ads") ? "hecho" : ""}`}
            >
              <span className="paso-numero num" aria-hidden="true">
                {fuentes.includes("meta_ads") ? "✓" : "2"}
              </span>
              <div className="paso-cuerpo">
                <strong>Meta Ads</strong>
                <p className="vacio">
                  {fuentes.includes("meta_ads")
                    ? "Competencia cargada."
                    : "Opcional pero mejora la cobertura del puntaje."}
                </p>
                {!fuentes.includes("meta_ads") && (
                  <code className="paso-comando">npm run ads</code>
                )}
              </div>
            </li>
            <li className={`paso-item ${puntaje ? "hecho" : ""}`}>
              <span className="paso-numero num" aria-hidden="true">
                {puntaje ? "✓" : "3"}
              </span>
              <div className="paso-cuerpo">
                <strong>Puntaje</strong>
                <p className="vacio">
                  {puntaje
                    ? "Calculado."
                    : "Con senales listas, recalcula desde el dashboard o corre score."}
                </p>
                {!puntaje && (
                  <code className="paso-comando">npm run score</code>
                )}
              </div>
            </li>
          </ol>
        </section>
      )}

      {desglose && (
        <section className="seccion">
          <h2>Como se compone el puntaje</h2>
          {desglose.items.map((item) => (
            <article key={item.criterio} className="criterio criterio-fila">
              <SignalDial value={item.valor} size={48} />
              <div className="criterio-cuerpo">
                <div className="criterio-titulo">
                  <strong>{item.criterio}</strong>
                  <span className="criterio-valor num">
                    {item.valor} / 100 · peso {item.peso}
                  </span>
                </div>
                <p className="nota">{item.nota}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      {serie.length > 1 && (
        <section className="seccion panel">
          <h2 className="panel-titulo">Interes de busqueda (12 meses)</h2>
          <p className="vacio panel-nota">
            Serie semanal de Google Trends. Curva suavizada, no picos crudos.
          </p>
          <GraficoInteres puntos={serie} />
        </section>
      )}

      {fuentes.map((fuente) => (
        <section key={fuente} className="seccion">
          <h2>{ETIQUETAS_FUENTE[fuente] ?? fuente}</h2>
          <div className="grilla-senales">
            {senales
              .filter(
                (senal) =>
                  senal.fuente === fuente && !SENALES_OCULTAS.has(senal.tipo_dato),
              )
              .map((senal) => (
                <div key={senal.id} className="senal">
                  <div className="clave">{senal.tipo_dato.replace(/_/g, " ")}</div>
                  <div className="dato">
                    {senal.valor ?? senal.valor_texto ?? "-"}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}

    </main>
  );
}

function leerDesglose(json: string | null): DesgloseGuardado | null {
  if (!json) return null;

  try {
    const datos = JSON.parse(json) as DesgloseGuardado;
    return Array.isArray(datos.items) ? datos : null;
  } catch {
    return null;
  }
}

function leerSerie(senales: Senal[]): { fecha: string; valor: number }[] {
  const serie = senales.find((senal) => senal.tipo_dato === "serie_12m");
  if (!serie?.valor_texto) return [];

  try {
    return JSON.parse(serie.valor_texto) as { fecha: string; valor: number }[];
  } catch {
    return [];
  }
}

function tieneVolumenBajo(senales: Senal[]): boolean {
  return (
    senales.find((senal) => senal.tipo_dato === "volumen_bajo")?.valor_texto ===
    "si"
  );
}
