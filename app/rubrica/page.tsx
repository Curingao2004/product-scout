import CountUp from "@/components/CountUp";
import { getDb, type CriterioRubrica } from "@/lib/db";

export const dynamic = "force-dynamic";

const PESO_MAXIMO = 5;

export default function RubricaPage() {
  const criterios = getDb()
    .prepare("SELECT * FROM rubrica ORDER BY peso DESC, criterio")
    .all() as CriterioRubrica[];

  const pesoTotal = criterios.reduce((suma, fila) => suma + fila.peso, 0);
  const maximos = criterios.filter((fila) => fila.peso === PESO_MAXIMO).length;

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Rubrica</h1>
        <p>
          Los criterios de producto ganador que se extrajeron de videos de
          expertos. Se usan para puntuar cada producto y para el analisis bajo
          demanda.
        </p>
      </header>

      {criterios.length === 0 ? (
        <section className="estado-vacio">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="estado-vacio-icono"
          >
            <polyline points="3 6 4.8 7.8 8 4.5" />
            <polyline points="3 13 4.8 14.8 8 11.5" />
            <polyline points="3 20 4.8 21.8 8 18.5" />
            <line x1="11" y1="6" x2="21" y2="6" />
            <line x1="11" y1="13" x2="21" y2="13" />
            <line x1="11" y1="20" x2="21" y2="20" />
          </svg>
          <p className="estado-vacio-titulo">Todavia no hay rubrica</p>
          <p className="vacio">
            Corre <code>npm run rubrica</code> en la terminal para armarla a
            partir de videos de YouTube.
          </p>
        </section>
      ) : (
        <>
          <section className="resumen">
            <div className="tarjeta">
              <div className="etiqueta">Criterios</div>
              <div className="valor">
                <CountUp valor={criterios.length} />
              </div>
            </div>
            <div className="tarjeta">
              <div className="etiqueta">Peso total</div>
              <div className="valor">
                <CountUp valor={pesoTotal} />
              </div>
            </div>
            <div className="tarjeta">
              <div className="etiqueta">Peso maximo</div>
              <div className="valor">
                <CountUp valor={maximos} />
              </div>
              <div className="tarjeta-nota">
                criterios con <span className="num">{PESO_MAXIMO}/{PESO_MAXIMO}</span>
              </div>
            </div>
          </section>

          <ul className="criterios">
            {criterios.map((criterio, indice) => (
              <li key={criterio.id} className="criterio card-hover">
                <div className="criterio-cabecera">
                  <div className="criterio-indice num">{indice + 1}</div>
                  <h2 className="criterio-nombre">{criterio.criterio}</h2>
                  <Peso valor={criterio.peso} />
                </div>
                {criterio.descripcion && (
                  <p className="criterio-descripcion">{criterio.descripcion}</p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function Peso({ valor }: { valor: number }) {
  return (
    <span className="peso" title={`Peso ${valor} de ${PESO_MAXIMO}`}>
      <span className="peso-puntos" aria-hidden="true">
        {Array.from({ length: PESO_MAXIMO }, (_, indice) => (
          <span
            key={indice}
            className={`peso-punto ${indice < valor ? "lleno" : ""}`}
          />
        ))}
      </span>
      <span className="peso-numero">
        {valor}/{PESO_MAXIMO}
      </span>
    </span>
  );
}
