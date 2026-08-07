"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import SignalDial from "@/components/SignalDial";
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
  const router = useRouter();
  const [columna, setColumna] = useState<Columna>("puntaje");
  const [ascendente, setAscendente] = useState(false);
  const [categoria, setCategoria] = useState("todas");
  const [tendencia, setTendencia] = useState("todas");
  const [minimo, setMinimo] = useState("");
  const [maximo, setMaximo] = useState("");
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [recalculando, setRecalculando] = useState(false);
  const [mensajeAccion, setMensajeAccion] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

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
      if (tendencia !== "todas" && fila.direccion !== tendencia) return false;
      if (min !== null && (fila.puntaje ?? -1) < min) return false;
      if (max !== null && (fila.puntaje ?? 101) > max) return false;
      return true;
    });

    return [...filtradas].sort((a, b) => comparar(a, b, columna, ascendente));
  }, [filas, categoria, tendencia, minimo, maximo, columna, ascendente]);

  const idsVisibles = visibles.map((fila) => fila.id);
  const todosVisiblesSeleccionados =
    idsVisibles.length > 0 &&
    idsVisibles.every((id) => seleccionados.has(id));

  function ordenarPor(clave: Columna) {
    if (clave === columna) {
      setAscendente((previo) => !previo);
    } else {
      setColumna(clave);
      setAscendente(clave === "nombre" || clave === "categoria");
    }
  }

  function alternarUno(id: number) {
    setSeleccionados((previos) => {
      const siguiente = new Set(previos);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  }

  function alternarTodos() {
    setSeleccionados((previos) => {
      if (todosVisiblesSeleccionados) {
        const siguiente = new Set(previos);
        for (const id of idsVisibles) siguiente.delete(id);
        return siguiente;
      }
      const siguiente = new Set(previos);
      for (const id of idsVisibles) siguiente.add(id);
      return siguiente;
    });
  }

  async function recalcularPuntajes() {
    if (recalculando) return;

    setRecalculando(true);
    setMensajeAccion(null);
    setErrorAccion(null);

    try {
      const respuesta = await fetch("/api/scoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setErrorAccion(datos.error ?? "No se pudieron recalcular los puntajes.");
        return;
      }

      const calculados = Array.isArray(datos.calculados)
        ? datos.calculados.length
        : 0;
      const omitidos = Array.isArray(datos.omitidos) ? datos.omitidos.length : 0;

      setMensajeAccion(
        omitidos > 0
          ? `Recalculados ${calculados}. ${omitidos} sin senales suficientes.`
          : `Recalculados ${calculados} productos.`,
      );
      router.refresh();
    } catch {
      setErrorAccion("No se pudo contactar al servidor.");
    } finally {
      setRecalculando(false);
    }
  }

  const hayFiltros =
    categoria !== "todas" ||
    tendencia !== "todas" ||
    minimo !== "" ||
    maximo !== "";

  const columnasTotales = COLUMNAS.length + 1;

  return (
    <>
      <div className="acciones-tabla">
        <div className="acciones-izquierda">
          <button
            type="button"
            className="boton"
            onClick={recalcularPuntajes}
            disabled={recalculando}
          >
            {recalculando ? "Recalculando..." : "Recalcular puntajes"}
          </button>
          <button
            type="button"
            className="boton boton-secundario"
            disabled={seleccionados.size < 2}
            onClick={() => {
              const ids = [...seleccionados].slice(0, 4).join(",");
              router.push(`/comparar?ids=${ids}`);
            }}
            title={
              seleccionados.size < 2
                ? "Selecciona al menos 2 productos"
                : seleccionados.size > 4
                  ? "Se comparan los primeros 4"
                  : "Comparar seleccionados"
            }
          >
            Comparar
            {seleccionados.size >= 2
              ? ` (${Math.min(seleccionados.size, 4)})`
              : ""}
          </button>
          <span className="vacio acciones-nota">
            {seleccionados.size === 0
              ? "Selecciona 2 a 4 productos para compararlos"
              : `${seleccionados.size} seleccionado${seleccionados.size === 1 ? "" : "s"}`}
          </span>
        </div>
        {seleccionados.size > 0 && (
          <button
            type="button"
            className="boton-texto"
            onClick={() => setSeleccionados(new Set())}
          >
            Limpiar seleccion
          </button>
        )}
      </div>

      {(mensajeAccion || errorAccion) && (
        <div className={`aviso-caja ${errorAccion ? "aviso-error" : ""}`}>
          {errorAccion ?? mensajeAccion}
        </div>
      )}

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
          <label htmlFor="tendencia">Tendencia</label>
          <select
            id="tendencia"
            value={tendencia}
            onChange={(evento) => setTendencia(evento.target.value)}
          >
            <option value="todas">Todas</option>
            <option value="subiendo">Subiendo</option>
            <option value="estable">Estable</option>
            <option value="bajando">Bajando</option>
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
              setTendencia("todas");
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
              <th className="col-check">
                <input
                  type="checkbox"
                  checked={todosVisiblesSeleccionados}
                  onChange={alternarTodos}
                  aria-label="Seleccionar todos los visibles"
                  disabled={visibles.length === 0}
                />
              </th>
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
                <td colSpan={columnasTotales} className="vacio">
                  Ningun producto coincide con los filtros.
                </td>
              </tr>
            ) : (
              visibles.map((fila) => {
                const marcado = seleccionados.has(fila.id);
                return (
                  <tr key={fila.id} className={marcado ? "fila-seleccionada" : ""}>
                    <td className="col-check">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternarUno(fila.id)}
                        aria-label={`Seleccionar ${fila.nombre}`}
                      />
                    </td>
                    <td className="nombre-producto">
                      <Link href={`/productos/${fila.id}`}>{fila.nombre}</Link>
                    </td>
                    <td>
                      {fila.categoria ?? (
                        <span className="vacio">sin categoria</span>
                      )}
                    </td>
                    <td className="num">
                      {fila.puntaje === null ? (
                        <span className="vacio">sin calcular</span>
                      ) : (
                        <span className="puntaje-celda">
                          <SignalDial value={fila.puntaje} size={40} />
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
                        <span className="num">
                          {fila.cantidad_anuncios} (
                          {fila.dias_corriendo_max ?? 0} d)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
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
