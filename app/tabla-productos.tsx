"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FilaDashboard } from "@/lib/db";

type Columna =
  | "nombre"
  | "categoria"
  | "puntaje"
  | "cambio_pct"
  | "cantidad_anuncios";

const COLUMNAS: { clave: Columna; etiqueta: string; numerica: boolean }[] = [
  { clave: "nombre", etiqueta: "Producto", numerica: false },
  { clave: "categoria", etiqueta: "Categoria", numerica: false },
  { clave: "puntaje", etiqueta: "Puntaje", numerica: true },
  { clave: "cambio_pct", etiqueta: "Tendencia", numerica: true },
  { clave: "cantidad_anuncios", etiqueta: "Anuncios activos", numerica: true },
];

export default function TablaProductos({ filas }: { filas: FilaDashboard[] }) {
  const [columna, setColumna] = useState<Columna>("puntaje");
  const [ascendente, setAscendente] = useState(false);
  const [categoria, setCategoria] = useState("todas");
  const [minimo, setMinimo] = useState("");
  const [maximo, setMaximo] = useState("");

  const categorias = useMemo(
    () =>
      [...new Set(filas.map((fila) => fila.categoria).filter(Boolean))].sort() as string[],
    [filas],
  );

  const visibles = useMemo(() => {
    const min = minimo === "" ? null : Number(minimo);
    const max = maximo === "" ? null : Number(maximo);

    const filtradas = filas.filter((fila) => {
      if (categoria !== "todas" && fila.categoria !== categoria) return false;
      if (min !== null && (fila.puntaje ?? -1) < min) return false;
      if (max !== null && (fila.puntaje ?? 101) > max) return false;
      return true;
    });

    return [...filtradas].sort((a, b) => comparar(a, b, columna, ascendente));
  }, [filas, categoria, minimo, maximo, columna, ascendente]);

  function ordenarPor(clave: Columna) {
    if (clave === columna) {
      setAscendente((previo) => !previo);
    } else {
      setColumna(clave);
      setAscendente(clave === "nombre" || clave === "categoria");
    }
  }

  const hayFiltros =
    categoria !== "todas" || minimo !== "" || maximo !== "";

  return (
    <>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="categoria">Categoria</label>
          <select
            id="categoria"
            value={categoria}
            onChange={(evento) => setCategoria(evento.target.value)}
          >
            <option value="todas">Todas</option>
            {categorias.map((nombre) => (
              <option key={nombre} value={nombre}>
                {nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="campo">
          <label htmlFor="minimo">Puntaje desde</label>
          <input
            id="minimo"
            type="number"
            min={0}
            max={100}
            placeholder="0"
            value={minimo}
            onChange={(evento) => setMinimo(evento.target.value)}
          />
        </div>

        <div className="campo">
          <label htmlFor="maximo">Puntaje hasta</label>
          <input
            id="maximo"
            type="number"
            min={0}
            max={100}
            placeholder="100"
            value={maximo}
            onChange={(evento) => setMaximo(evento.target.value)}
          />
        </div>

        {hayFiltros && (
          <button
            type="button"
            className="boton-texto"
            onClick={() => {
              setCategoria("todas");
              setMinimo("");
              setMaximo("");
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      <div className="tabla-caja">
        <table>
          <thead>
            <tr>
              {COLUMNAS.map((col) => (
                <th key={col.clave} className={col.numerica ? "num" : ""}>
                  <button type="button" onClick={() => ordenarPor(col.clave)}>
                    {col.etiqueta}
                    {columna === col.clave ? (ascendente ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={COLUMNAS.length} className="vacio">
                  Ningun producto coincide con los filtros.
                </td>
              </tr>
            ) : (
              visibles.map((fila) => (
                <tr key={fila.id}>
                  <td className="nombre-producto">
                    <Link href={`/productos/${fila.id}`}>{fila.nombre}</Link>
                  </td>
                  <td>
                    {fila.categoria ?? <span className="vacio">sin categoria</span>}
                  </td>
                  <td className="num">
                    {fila.puntaje === null ? (
                      <span className="vacio">sin calcular</span>
                    ) : (
                      <span className="puntaje-celda">
                        <span className="barra">
                          <span style={{ width: `${fila.puntaje}%` }} />
                        </span>
                        <strong>{fila.puntaje}</strong>
                      </span>
                    )}
                  </td>
                  <td className="num">
                    <InsigniaTendencia fila={fila} />
                  </td>
                  <td className="num">
                    {fila.cantidad_anuncios === null ? (
                      <span className="vacio">sin datos</span>
                    ) : (
                      `${fila.cantidad_anuncios} (${fila.dias_corriendo_max ?? 0} d)`
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function InsigniaTendencia({ fila }: { fila: FilaDashboard }) {
  if (!fila.direccion) return <span className="vacio">sin datos</span>;

  const signo = (fila.cambio_pct ?? 0) > 0 ? "+" : "";
  const dudosa = fila.volumen_bajo === "si";

  return (
    <span
      className={`insignia ${dudosa ? "aviso" : fila.direccion}`}
      title={
        dudosa
          ? "Volumen de busqueda muy bajo: la tendencia no es confiable"
          : undefined
      }
    >
      {fila.direccion} {signo}
      {fila.cambio_pct ?? 0}%{dudosa ? " ?" : ""}
    </span>
  );
}

function comparar(
  a: FilaDashboard,
  b: FilaDashboard,
  columna: Columna,
  ascendente: boolean,
): number {
  const factor = ascendente ? 1 : -1;
  const valorA = a[columna];
  const valorB = b[columna];

  // Las filas sin dato siempre quedan al final, ordene como ordene.
  if (valorA === null && valorB === null) return 0;
  if (valorA === null) return 1;
  if (valorB === null) return -1;

  if (typeof valorA === "number" && typeof valorB === "number") {
    return (valorA - valorB) * factor;
  }

  return String(valorA).localeCompare(String(valorB)) * factor;
}
