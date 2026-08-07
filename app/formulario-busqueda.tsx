"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FILTROS_BUSQUEDA,
  valoresPorDefecto,
  type ValoresFiltros,
} from "@/lib/filtros";

/**
 * Input de producto mas los filtros de busqueda. Los filtros se dibujan solos
 * desde FILTROS_BUSQUEDA y viajan como query params a la pantalla de analisis.
 */
export default function FormularioBusqueda({
  etiqueta,
  placeholder = "ej: masajeador de cuello",
  consultaInicial = "",
  valoresIniciales,
}: {
  etiqueta: string;
  placeholder?: string;
  consultaInicial?: string;
  valoresIniciales?: ValoresFiltros;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(consultaInicial);
  const [filtros, setFiltros] = useState<ValoresFiltros>(
    () => valoresIniciales ?? valoresPorDefecto(),
  );

  function buscar(evento: React.FormEvent) {
    evento.preventDefault();
    const consulta = nombre.trim();
    if (!consulta) return;

    router.push(`/analizar?${new URLSearchParams({ q: consulta, ...filtros })}`);
  }

  return (
    <form onSubmit={buscar} className="analizador-form">
      <div className="campo crecer">
        <label htmlFor="consulta">{etiqueta}</label>
        <input
          id="consulta"
          type="text"
          placeholder={placeholder}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
        />
      </div>

      {FILTROS_BUSQUEDA.map((filtro) => (
        <div className="campo" key={filtro.id}>
          <label htmlFor={filtro.id}>{filtro.etiqueta}</label>
          <select
            id={filtro.id}
            value={filtros[filtro.id]}
            onChange={(evento) =>
              setFiltros((previos) => ({
                ...previos,
                [filtro.id]: evento.target.value,
              }))
            }
          >
            {filtro.opciones.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
      ))}

      <button type="submit" className="boton" disabled={!nombre.trim()}>
        Analizar
      </button>
    </form>
  );
}
