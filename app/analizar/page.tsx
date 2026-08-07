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
  const filtros = leerFiltros(params);
  const mercado = buscarMercado(filtros.mercado);

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Analizar</h1>
        <p>
          Busca quien esta vendiendo un producto hoy y lo evalua contra los
          criterios de tu rubrica.
        </p>
      </header>

      <section className="analizador">
        <FormularioBusqueda
          etiqueta="Producto a analizar"
          consultaInicial={consulta ?? ""}
          valoresIniciales={filtros}
        />
      </section>

      {consulta ? (
        <VistaAnalisis
          consulta={consulta}
          filtros={filtros}
          mercado={mercado.etiqueta}
        />
      ) : (
        <EstadoVacio mercado={mercado.etiqueta} />
      )}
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
        Se buscan tiendas de {mercado}. La busqueda tarda entre 30 y 60 segundos
        y el producto queda agregado a tu lista.
      </p>
    </section>
  );
}
