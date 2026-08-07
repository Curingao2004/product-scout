import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <main className="contenedor">
      <Link href="/dashboard" className="volver">
        ← Volver al listado
      </Link>

      <header className="encabezado" style={{ marginTop: 12 }}>
        <h1>{producto.nombre}</h1>
        <p>
          {producto.categoria ?? "sin categoria"}
          {puntaje
            ? ` · puntaje ${puntaje.puntaje} de 100`
            : " · todavia sin puntaje"}
          {desglose ? ` · rubrica evaluada ${desglose.cobertura}%` : ""}
        </p>
      </header>

      {!puntaje && (
        <div className="aviso-caja">
          Este producto todavia no tiene puntaje. Corre <code>npm run score</code>{" "}
          despues de recolectar senales.
        </div>
      )}

      {desglose && (
        <section className="seccion">
          <h2>Como se compone el puntaje</h2>
          {desglose.items.map((item) => (
            <article key={item.criterio} className="criterio">
              <div className="criterio-titulo">
                <strong>{item.criterio}</strong>
                <span className="criterio-valor">
                  {item.valor} / 100 · peso {item.peso}
                </span>
              </div>
              <div className="barra-ancha">
                <span style={{ width: `${item.valor}%` }} />
              </div>
              <p className="nota">{item.nota}</p>
            </article>
          ))}
        </section>
      )}

      {serie.length > 1 && (
        <section className="seccion">
          <h2>Interes de busqueda (12 meses)</h2>
          <div className="grafico">
            <Sparkline puntos={serie} />
          </div>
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

      {senales.length === 0 && (
        <div className="aviso-caja">
          No hay senales recolectadas para este producto todavia.
        </div>
      )}
    </main>
  );
}

function Sparkline({ puntos }: { puntos: { fecha: string; valor: number }[] }) {
  const ancho = 600;
  const alto = 90;
  const maximo = Math.max(...puntos.map((punto) => punto.valor), 1);

  const coordenadas = puntos.map((punto, indice) => {
    const x = (indice / (puntos.length - 1)) * ancho;
    const y = alto - (punto.valor / maximo) * (alto - 8) - 4;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none">
      <polyline
        points={`0,${alto} ${coordenadas.join(" ")} ${ancho},${alto}`}
        fill="var(--gris-suave)"
        stroke="none"
      />
      <polyline
        points={coordenadas.join(" ")}
        fill="none"
        stroke="var(--acento)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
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
