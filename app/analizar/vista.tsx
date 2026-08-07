"use client";

import { useEffect, useRef, useState } from "react";
import ResultadoAnalisis from "@/components/ResultadoAnalisis";
import type { ValoresFiltros } from "@/lib/filtros";

type Tienda = { nombre: string; url: string };

type Analisis = {
  resumen: string;
  fortalezas: string[];
  debilidades: string[];
  tiendas: Tienda[];
};

type Respuesta = {
  producto: { id: number; nombre: string };
  analisis: Analisis;
  mercado: { id: string; etiqueta: string };
  criterios_usados: number;
  fecha?: string;
};

type Resultado = { respuesta: Respuesta } | { error: string };

async function pedirAnalisis(
  nombre: string,
  filtros: ValoresFiltros,
): Promise<Resultado> {
  try {
    const peticion = await fetch("/api/analizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, ...filtros }),
    });
    const datos = await peticion.json();

    if (!peticion.ok) {
      return { error: datos.error ?? "No se pudo completar el analisis." };
    }
    return { respuesta: datos as Respuesta };
  } catch {
    return {
      error: "No se pudo contactar al servidor. Esta corriendo npm run dev?",
    };
  }
}

export default function VistaAnalisis({
  consulta,
  filtros,
  mercado,
}: {
  consulta: string;
  filtros: ValoresFiltros;
  mercado: string;
}) {
  const [segundos, setSegundos] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const pedido = useRef<{ clave: string; promesa: Promise<Resultado> } | null>(
    null,
  );
  const clave = JSON.stringify([consulta, filtros]);

  useEffect(() => {
    let activo = true;
    setError(null);
    setRespuesta(null);
    setSegundos(0);

    if (pedido.current?.clave !== clave) {
      const [nombre, valores] = JSON.parse(clave) as [string, ValoresFiltros];
      pedido.current = { clave, promesa: pedirAnalisis(nombre, valores) };
    }

    const cronometro = setInterval(() => setSegundos((s) => s + 1), 1000);

    pedido.current.promesa.then((resultado) => {
      clearInterval(cronometro);
      if (!activo) return;

      if ("error" in resultado) setError(resultado.error);
      else setRespuesta(resultado.respuesta);
    });

    return () => {
      activo = false;
      clearInterval(cronometro);
    };
  }, [clave]);

  if (!respuesta && !error) {
    return (
      <section className="bloque-carga">
        <div className="lupa">
          <span className="lupa-anillo" aria-hidden="true" />
          <svg viewBox="0 0 24 24" aria-hidden="true" className="lupa-icono">
            <circle cx="11" cy="11" r="6" />
            <line x1="15.5" y1="15.5" x2="21" y2="21" />
          </svg>
        </div>
        <p className="titulo-carga">Buscando &ldquo;{consulta}&rdquo;</p>
        <p className="mensaje-carga" role="status" key={mensajeDeEspera(segundos)}>
          {mensajeDeEspera(segundos)}
        </p>
        <p className="vacio">
          Mercado: {mercado}. Suele tardar entre 30 y 60 segundos.
        </p>
      </section>
    );
  }

  if (error) return <div className="aviso-caja aviso-error">{error}</div>;
  if (!respuesta) return null;

  return (
    <ResultadoAnalisis
      datos={{
        producto: respuesta.producto,
        resumen: respuesta.analisis.resumen,
        fortalezas: respuesta.analisis.fortalezas,
        debilidades: respuesta.analisis.debilidades,
        tiendas: respuesta.analisis.tiendas,
        mercadoEtiqueta: respuesta.mercado.etiqueta,
        criteriosUsados: respuesta.criterios_usados,
        fecha: respuesta.fecha,
        desdeCache: false,
      }}
    />
  );
}

const MENSAJES_CARGA = [
  "Buscando tiendas...",
  "Evaluando contra tu rubrica...",
  "Comparando precios y competencia...",
  "Casi listo...",
] as const;

function mensajeDeEspera(segundos: number): string {
  const indice = Math.min(
    MENSAJES_CARGA.length - 1,
    Math.floor(segundos / 8),
  );
  return MENSAJES_CARGA[indice];
}
