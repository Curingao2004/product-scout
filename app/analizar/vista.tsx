"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
    return { error: "No se pudo contactar al servidor. Esta corriendo npm run dev?" };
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
  // Cada analisis cuesta dinero: si el efecto se remonta, se reusa el pedido en curso.
  const pedido = useRef<{ clave: string; promesa: Promise<Resultado> } | null>(null);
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
        <p
          className="mensaje-carga"
          role="status"
          key={mensajeDeEspera(segundos)}
        >
          {mensajeDeEspera(segundos)}
        </p>
        <p className="vacio">Suele tardar entre 30 y 60 segundos.</p>
      </section>
    );
  }

  return (
    <>
      {error ? (
        <div className="aviso-caja">{error}</div>
      ) : (
        respuesta && (
          <article className="resultado">
            <header className="resultado-cabecera">
              <div>
                <p className="etiqueta-mercado">
                  {respuesta.mercado.etiqueta}
                </p>
                <h2 className="titulo-analisis">{respuesta.producto.nombre}</h2>
                <span className="vacio">
                  evaluado con{" "}
                  <span className="num">{respuesta.criterios_usados}</span>{" "}
                  criterios de tu rubrica
                </span>
              </div>
            </header>

            <p className="resumen-texto">{respuesta.analisis.resumen}</p>

            <div className="columnas">
              <Lista
                titulo="Fortalezas"
                clase="positivo"
                items={respuesta.analisis.fortalezas}
              />
              <Lista
                titulo="Debilidades"
                clase="negativo"
                items={respuesta.analisis.debilidades}
              />
            </div>

            <h3 className="subtitulo">Tiendas que lo estan vendiendo</h3>
            {respuesta.analisis.tiendas.length === 0 ? (
              <p className="vacio">
                No se encontraron tiendas concretas en la busqueda.
              </p>
            ) : (
              <ul className="tiendas">
                {respuesta.analisis.tiendas.map((tienda) => (
                  <li key={tienda.url}>
                    <a
                      href={tienda.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {tienda.nombre}
                      <span className="dominio num">{dominio(tienda.url)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            <Link
              href={`/productos/${respuesta.producto.id}`}
              className="enlace"
            >
              Ver las senales de este producto →
            </Link>
          </article>
        )
      )}
    </>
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

const MENSAJES_CARGA = [
  "Buscando tiendas...",
  "Evaluando contra tu rubrica...",
  "Comparando precios y competencia...",
  "Casi listo...",
] as const;

/** Rota el mensaje cada ~8s; el key del JSX fuerza el fade al cambiar. */
function mensajeDeEspera(segundos: number): string {
  const indice = Math.min(
    MENSAJES_CARGA.length - 1,
    Math.floor(segundos / 8),
  );
  return MENSAJES_CARGA[indice];
}

function dominio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
