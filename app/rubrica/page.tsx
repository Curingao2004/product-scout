import { getDb, type CriterioRubrica } from "@/lib/db";

export const dynamic = "force-dynamic";

const PESO_MAXIMO = 5;

export default function RubricaPage() {
  const criterios = getDb()
    .prepare("SELECT * FROM rubrica ORDER BY peso DESC, criterio")
    .all() as CriterioRubrica[];

  const pesoTotal = criterios.reduce((suma, fila) => suma + fila.peso, 0);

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
              <div className="valor">{criterios.length}</div>
              <div className="etiqueta">Criterios</div>
            </div>
            <div className="tarjeta">
              <div className="valor">{pesoTotal}</div>
              <div className="etiqueta">Peso total</div>
            </div>
            <div className="tarjeta">
              <div className="valor">
                {criterios.filter((fila) => fila.peso === PESO_MAXIMO).length}
              </div>
              <div className="etiqueta">Criterios de peso maximo</div>
            </div>
          </section>

          <ul className="criterios">
            {criterios.map((criterio) => (
              <li key={criterio.id} className="criterio">
                <div className="criterio-cabecera">
                  <h2 className="criterio-titulo">{criterio.criterio}</h2>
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
