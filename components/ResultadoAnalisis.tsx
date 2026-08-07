import Link from "next/link";

export type TiendaAnalisis = { nombre: string; url: string };

export type DatosResultadoAnalisis = {
  producto: { id: number; nombre: string };
  resumen: string;
  fortalezas: string[];
  debilidades: string[];
  tiendas: TiendaAnalisis[];
  mercadoEtiqueta: string;
  criteriosUsados?: number;
  fecha?: string;
  desdeCache?: boolean;
  urlActualizar?: string;
};

export default function ResultadoAnalisis({
  datos,
}: {
  datos: DatosResultadoAnalisis;
}) {
  return (
    <article className="resultado">
      <header className="resultado-cabecera">
        <div>
          <p className="etiqueta-mercado">{datos.mercadoEtiqueta}</p>
          <h2 className="titulo-analisis">{datos.producto.nombre}</h2>
          <span className="vacio">
            {datos.criteriosUsados !== undefined && (
              <>
                evaluado con{" "}
                <span className="num">{datos.criteriosUsados}</span> criterios
                de tu rubrica
              </>
            )}
            {datos.fecha && (
              <>
                {datos.criteriosUsados !== undefined ? " · " : ""}
                <span className="num">{formatearFecha(datos.fecha)}</span>
              </>
            )}
          </span>
        </div>
        {datos.desdeCache && (
          <span className="insignia estable">Guardado · sin costo</span>
        )}
      </header>

      {datos.desdeCache && datos.urlActualizar && (
        <div className="aviso-caja aviso-cache">
          Este resultado ya estaba guardado. No se gasto API.{" "}
          <Link href={datos.urlActualizar}>Actualizar analisis</Link> (esto si
          consume cuota).
        </div>
      )}

      <p className="resumen-texto">{datos.resumen}</p>

      <div className="columnas">
        <Lista titulo="Fortalezas" clase="positivo" items={datos.fortalezas} />
        <Lista
          titulo="Debilidades"
          clase="negativo"
          items={datos.debilidades}
        />
      </div>

      <h3 className="subtitulo">Tiendas que lo estan vendiendo</h3>
      {datos.tiendas.length === 0 ? (
        <p className="vacio">No se encontraron tiendas concretas en la busqueda.</p>
      ) : (
        <ul className="tiendas">
          {datos.tiendas.map((tienda) => (
            <li key={tienda.url}>
              <a href={tienda.url} target="_blank" rel="noopener noreferrer">
                {tienda.nombre}
                <span className="dominio num">{dominio(tienda.url)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <Link href={`/productos/${datos.producto.id}`} className="enlace">
        Ver las senales de este producto →
      </Link>
    </article>
  );
}

function Lista({
  titulo,
  clase,
  items,
}: {
  titulo: string;
  clase: string;
  items: string[];
}) {
  return (
    <div>
      <h3 className="subtitulo">{titulo}</h3>
      {items.length === 0 ? (
        <p className="vacio">Sin datos.</p>
      ) : (
        <ul className={`puntos ${clase}`}>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function dominio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function formatearFecha(fecha: string): string {
  // SQLite: "2026-08-07 04:50:54"
  const [dia, hora] = fecha.split(" ");
  if (!dia) return fecha;
  const [, mes, d] = dia.split("-");
  return hora ? `${d}/${mes} ${hora.slice(0, 5)}` : `${d}/${mes}`;
}
