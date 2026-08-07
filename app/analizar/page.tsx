import type { ReactNode } from "react";
import Link from "next/link";
import HistorialAnalisis from "@/components/HistorialAnalisis";
import ResultadoAnalisis from "@/components/ResultadoAnalisis";
import { analisisADatosUI } from "@/lib/analisis-ui";
import {
  getDb,
  obtenerAnalisisPorId,
  obtenerHistorialAnalisis,
  buscarAnalisisGuardado,
  type CriterioRubrica,
} from "@/lib/db";
import { leerFiltros } from "@/lib/filtros";
import { buscarMercado } from "@/lib/mercados";
import FormularioBusqueda from "../formulario-busqueda";
import VistaAnalisis from "./vista";

export const dynamic = "force-dynamic";

export default async function AnalizarPage({
  searchParams,
}: PageProps<"/analizar">) {
  const params = await searchParams;
  const consulta = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim();
  const analisisId = Number(
    Array.isArray(params.analisis) ? params.analisis[0] : params.analisis,
  );
  const forzarNuevo =
    (Array.isArray(params.nuevo) ? params.nuevo[0] : params.nuevo) === "1";

  const filtros = leerFiltros(params);
  const mercado = buscarMercado(filtros.mercado);
  const historial = obtenerHistorialAnalisis(15);
  const criterios = (
    getDb().prepare("SELECT * FROM rubrica").all() as CriterioRubrica[]
  ).length;

  // 1) Abrir un analisis concreto del historial (sin API).
  if (Number.isInteger(analisisId) && analisisId > 0) {
    const guardado = obtenerAnalisisPorId(analisisId);
    if (guardado) {
      const urlActualizar = `/analizar?q=${encodeURIComponent(guardado.nombre)}&mercado=${encodeURIComponent(guardado.mercado ?? mercado.id)}&nuevo=1`;
      return (
        <PaginaAnalizar
          consulta={guardado.nombre}
          filtros={{ ...filtros, mercado: guardado.mercado ?? mercado.id }}
          mercadoEtiqueta={buscarMercado(guardado.mercado).etiqueta}
          historial={historial}
        >
          <ResultadoAnalisis
            datos={analisisADatosUI(guardado, {
              criteriosUsados: criterios,
              urlActualizar,
            })}
          />
        </PaginaAnalizar>
      );
    }
  }

  // 2) Misma consulta + mercado ya analizados → reusar cache (sin API).
  if (consulta && !forzarNuevo) {
    const guardado = buscarAnalisisGuardado(consulta, mercado.id);
    if (guardado) {
      const urlActualizar = `/analizar?q=${encodeURIComponent(consulta)}&mercado=${encodeURIComponent(mercado.id)}&nuevo=1`;
      return (
        <PaginaAnalizar
          consulta={consulta}
          filtros={filtros}
          mercadoEtiqueta={mercado.etiqueta}
          historial={historial}
        >
          <ResultadoAnalisis
            datos={analisisADatosUI(guardado, {
              criteriosUsados: criterios,
              urlActualizar,
            })}
          />
        </PaginaAnalizar>
      );
    }
  }

  // 3) Analisis nuevo (solo si no hay cache o pediste actualizar).
  if (consulta) {
    return (
      <PaginaAnalizar
        consulta={consulta}
        filtros={filtros}
        mercadoEtiqueta={mercado.etiqueta}
        historial={historial}
      >
        {forzarNuevo && (
          <div className="aviso-caja">
            Vas a generar un analisis nuevo. Esto consume cuota de Anthropic.
          </div>
        )}
        <VistaAnalisis
          consulta={consulta}
          filtros={filtros}
          mercado={mercado.etiqueta}
        />
      </PaginaAnalizar>
    );
  }

  // 4) Home de analizar: vacio + historial.
  return (
    <PaginaAnalizar
      consulta=""
      filtros={filtros}
      mercadoEtiqueta={mercado.etiqueta}
      historial={historial}
    >
      <EstadoVacio mercado={mercado.etiqueta} />
    </PaginaAnalizar>
  );
}

function PaginaAnalizar({
  consulta,
  filtros,
  mercadoEtiqueta,
  historial,
  children,
}: {
  consulta: string;
  filtros: ReturnType<typeof leerFiltros>;
  mercadoEtiqueta: string;
  historial: ReturnType<typeof obtenerHistorialAnalisis>;
  children: ReactNode;
}) {
  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Analizar</h1>
        <p>
          Busca quien esta vendiendo un producto hoy. Si ya lo analizaste, se
          reabre el guardado sin gastar API.
        </p>
      </header>

      <section className="analizador">
        <FormularioBusqueda
          etiqueta="Producto a analizar"
          consultaInicial={consulta}
          valoresIniciales={filtros}
        />
        <p className="vacio">
          Mercado actual: {mercadoEtiqueta}. Abrir un item del historial es
          gratis; solo &quot;Actualizar analisis&quot; vuelve a consultar.
        </p>
      </section>

      {children}

      <HistorialAnalisis historial={historial} />
    </main>
  );
}

function EstadoVacio({ mercado }: { mercado: string }) {
  return (
    <section className="estado-vacio">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="estado-vacio-icono">
        <circle cx="11" cy="11" r="6" />
        <line x1="15.5" y1="15.5" x2="21" y2="21" />
      </svg>
      <p className="estado-vacio-titulo">Escribi un producto para empezar</p>
      <p className="vacio">
        Se buscan tiendas de {mercado}. La busqueda nueva tarda 30–60s. Si ya
        existe en el historial, se reutiliza al instante.
      </p>
      <p className="vacio">
        Tip: tambien podes{" "}
        <Link href="/dashboard" className="enlace-inline">
          ir al dashboard
        </Link>{" "}
        y analizar desde ahi.
      </p>
    </section>
  );
}
