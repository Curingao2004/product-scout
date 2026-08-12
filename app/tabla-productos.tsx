"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import SignalDial from "@/components/SignalDial";
import { TablaSkeleton } from "@/components/Skeleton";
import Toast, { type ToastEstado } from "@/components/Toast";
import {
  BANDEJAS,
  contarBandejas,
  elegirBandejaInicial,
  filtrarBandeja,
  type BandejaId,
} from "@/lib/bandeja";
import type { FilaDashboard } from "@/lib/db";
import { etiquetaFrescura, nivelFrescura } from "@/lib/frescura";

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

const VACIO_BANDEJA: Record<BandejaId, string> = {
  todos: "No hay productos en la base todavia.",
  favoritos: "Todavia no pineaste productos. Usa la estrella en una fila.",
  top: "Todavia no hay top oportunidades (puntaje ≥ 65, sin volumen bajo ni baja).",
  subiendo: "Ningun producto activo esta subiendo en Trends.",
  revisar: "Nada pendiente de revision. Buena senal.",
  descartados: "No hay productos descartados. Usa “Descartar” en una fila.",
};

export default function TablaProductos({ filas }: { filas: FilaDashboard[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const filtroCategoriaRef = useRef<HTMLSelectElement>(null);
  const [bandeja, setBandeja] = useState<BandejaId>(() =>
    elegirBandejaInicial(filas),
  );
  const [columna, setColumna] = useState<Columna>("puntaje");
  const [ascendente, setAscendente] = useState(false);
  const [categoria, setCategoria] = useState("todas");
  const [tendencia, setTendencia] = useState("todas");
  const [minimo, setMinimo] = useState("");
  const [maximo, setMaximo] = useState("");
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [recalculando, setRecalculando] = useState(false);
  const [moviendoId, setMoviendoId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastEstado>(null);
  const cerrarToast = useCallback(() => setToast(null), []);
  const cargando = isPending || recalculando;

  function refrescar() {
    startTransition(() => {
      router.refresh();
    });
  }

  useEffect(() => {
    function onTecla(evento: KeyboardEvent) {
      if (evento.key !== "/" || evento.metaKey || evento.ctrlKey || evento.altKey)
        return;
      const destino = evento.target as HTMLElement | null;
      if (
        destino &&
        (destino.tagName === "INPUT" ||
          destino.tagName === "TEXTAREA" ||
          destino.tagName === "SELECT" ||
          destino.isContentEditable)
      ) {
        return;
      }
      evento.preventDefault();
      filtroCategoriaRef.current?.focus();
    }

    window.addEventListener("keydown", onTecla);
    return () => window.removeEventListener("keydown", onTecla);
  }, []);

  const conteos = useMemo(() => contarBandejas(filas), [filas]);
  const notaBandeja =
    BANDEJAS.find((item) => item.id === bandeja)?.nota ?? "";

  const categorias = useMemo(
    () =>
      [
        ...new Set(
          filtrarBandeja(filas, bandeja)
            .map((fila) => fila.categoria)
            .filter(Boolean),
        ),
      ].sort() as string[],
    [filas, bandeja],
  );

  const visibles = useMemo(() => {
    const min = minimo === "" ? null : Number(minimo);
    const max = maximo === "" ? null : Number(maximo);
    const deBandeja = filtrarBandeja(filas, bandeja);

    const filtradas = deBandeja.filter((fila) => {
      if (categoria !== "todas" && fila.categoria !== categoria) return false;
      if (tendencia !== "todas" && fila.direccion !== tendencia) return false;
      if (min !== null && (fila.puntaje ?? -1) < min) return false;
      if (max !== null && (fila.puntaje ?? 101) > max) return false;
      return true;
    });

    return [...filtradas].sort((a, b) => {
      const fav = (b.favorito !== 0 ? 1 : 0) - (a.favorito !== 0 ? 1 : 0);
      if (fav !== 0) return fav;
      return comparar(a, b, columna, ascendente);
    });
  }, [
    filas,
    bandeja,
    categoria,
    tendencia,
    minimo,
    maximo,
    columna,
    ascendente,
  ]);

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

  function cambiarBandeja(siguiente: BandejaId) {
    setBandeja(siguiente);
    setSeleccionados(new Set());
    setCategoria("todas");
    setTendencia("todas");
    setMinimo("");
    setMaximo("");
    setToast(null);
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
    setToast(null);

    try {
      const respuesta = await fetch("/api/scoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setToast({
          tipo: "error",
          texto: datos.error ?? "No se pudieron recalcular los puntajes.",
        });
        return;
      }

      const calculados = Array.isArray(datos.calculados)
        ? datos.calculados.length
        : 0;
      const omitidos = Array.isArray(datos.omitidos) ? datos.omitidos.length : 0;

      setToast({
        tipo: "ok",
        texto:
          omitidos > 0
            ? `Recalculados ${calculados}. ${omitidos} sin senales suficientes.`
            : `Recalculados ${calculados} productos.`,
      });
      refrescar();
    } catch {
      setToast({ tipo: "error", texto: "No se pudo contactar al servidor." });
    } finally {
      setRecalculando(false);
    }
  }

  async function cambiarActivo(id: number, activo: boolean, nombre: string) {
    if (moviendoId !== null) return;

    setMoviendoId(id);
    setToast(null);

    try {
      const respuesta = await fetch(`/api/productos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo }),
      });
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setToast({
          tipo: "error",
          texto: datos.error ?? "No se pudo actualizar el producto.",
        });
        return;
      }

      setSeleccionados((previos) => {
        const siguiente = new Set(previos);
        siguiente.delete(id);
        return siguiente;
      });
      setToast({
        tipo: "ok",
        texto: activo
          ? `“${nombre}” volvio a la bandeja activa.`
          : `“${nombre}” paso a Descartados.`,
      });
      refrescar();
    } catch {
      setToast({ tipo: "error", texto: "No se pudo contactar al servidor." });
    } finally {
      setMoviendoId(null);
    }
  }

  async function cambiarFavorito(
    id: number,
    favorito: boolean,
    nombre: string,
  ) {
    if (moviendoId !== null) return;

    setMoviendoId(id);
    setToast(null);

    try {
      const respuesta = await fetch(`/api/productos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorito }),
      });
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setToast({
          tipo: "error",
          texto: datos.error ?? "No se pudo actualizar el favorito.",
        });
        return;
      }

      setToast({
        tipo: "ok",
        texto: favorito
          ? `“${nombre}” agregado a Favoritos.`
          : `“${nombre}” sacado de Favoritos.`,
      });
      refrescar();
    } catch {
      setToast({ tipo: "error", texto: "No se pudo contactar al servidor." });
    } finally {
      setMoviendoId(null);
    }
  }

  const hayFiltros =
    categoria !== "todas" ||
    tendencia !== "todas" ||
    minimo !== "" ||
    maximo !== "";

  const columnasTotales = COLUMNAS.length + 2;

  return (
    <>
      <nav className="bandeja" aria-label="Bandeja de decisiones">
        {BANDEJAS.map((item) => {
          const activa = bandeja === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bandeja-tab ${activa ? "activa" : ""}`}
              aria-current={activa ? "page" : undefined}
              onClick={() => cambiarBandeja(item.id)}
            >
              <span>{item.etiqueta}</span>
              <span className="bandeja-conteo num">{conteos[item.id]}</span>
            </button>
          );
        })}
      </nav>
      <p className="bandeja-nota vacio">{notaBandeja}</p>

      <div className="acciones-tabla">
        <div className="acciones-izquierda">
          <button
            type="button"
            className="boton"
            onClick={recalcularPuntajes}
            disabled={recalculando || bandeja === "descartados"}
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

      <Toast toast={toast} onCerrar={cerrarToast} />

      <div className="filtros">
        <div className="campo">
          <label htmlFor="categoria">Categoria (atajo /)</label>
          <select
            id="categoria"
            ref={filtroCategoriaRef}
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

      {cargando ? (
        <TablaSkeleton filas={Math.max(4, Math.min(visibles.length || 5, 8))} />
      ) : (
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
                <th className="col-accion">Accion</th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 ? (
                <tr>
                  <td colSpan={columnasTotales} className="vacio">
                    {hayFiltros
                      ? "Ningun producto coincide con los filtros."
                      : VACIO_BANDEJA[bandeja]}
                  </td>
                </tr>
              ) : (
                visibles.map((fila) => {
                  const marcado = seleccionados.has(fila.id);
                  const descartado = fila.activo === 0;
                  return (
                    <tr
                      key={fila.id}
                      className={marcado ? "fila-seleccionada" : ""}
                    >
                      <td className="col-check">
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() => alternarUno(fila.id)}
                          aria-label={`Seleccionar ${fila.nombre}`}
                        />
                      </td>
                      <td className="nombre-producto">
                        <span className="nombre-con-frescura">
                          <button
                            type="button"
                            className={`boton-favorito ${fila.favorito !== 0 ? "activo" : ""}`}
                            disabled={moviendoId === fila.id}
                            aria-label={
                              fila.favorito !== 0
                                ? `Sacar ${fila.nombre} de favoritos`
                                : `Agregar ${fila.nombre} a favoritos`
                            }
                            title={
                              fila.favorito !== 0
                                ? "Sacar de favoritos"
                                : "Agregar a favoritos"
                            }
                            onClick={() =>
                              cambiarFavorito(
                                fila.id,
                                fila.favorito === 0,
                                fila.nombre,
                              )
                            }
                          >
                            ★
                          </button>
                          <span
                            className={`frescura frescura-${nivelFrescura(fila.fecha_calculo)}`}
                            title={etiquetaFrescura(
                              nivelFrescura(fila.fecha_calculo),
                            )}
                            aria-label={etiquetaFrescura(
                              nivelFrescura(fila.fecha_calculo),
                            )}
                          />
                          <Link href={`/productos/${fila.id}`}>
                            {fila.nombre}
                          </Link>
                        </span>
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
                      <td className="col-accion">
                        <button
                          type="button"
                          className="boton-texto"
                          disabled={moviendoId === fila.id}
                          onClick={() =>
                            cambiarActivo(fila.id, descartado, fila.nombre)
                          }
                        >
                          {moviendoId === fila.id
                            ? "..."
                            : descartado
                              ? "Restaurar"
                              : "Descartar"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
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
