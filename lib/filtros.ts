import { MERCADOS, MERCADO_POR_DEFECTO } from "./mercados";

export type OpcionFiltro = { valor: string; etiqueta: string };

export type FiltroBusqueda = {
  id: string;
  etiqueta: string;
  opciones: OpcionFiltro[];
  porDefecto: string;
};

/**
 * Filtros que acompanan al buscador de analisis. El buscador los dibuja solos
 * y viajan como query params hasta la ruta de API.
 *
 * Para agregar uno nuevo: sumalo a esta lista y leelo en
 * app/api/analizar/route.ts, que es donde se decide que hace.
 */
export const FILTROS_BUSQUEDA: FiltroBusqueda[] = [
  {
    id: "mercado",
    etiqueta: "Mercado",
    opciones: MERCADOS.map((mercado) => ({
      valor: mercado.id,
      etiqueta: mercado.etiqueta,
    })),
    porDefecto: MERCADO_POR_DEFECTO.id,
  },
];

export type ValoresFiltros = Record<string, string>;

export function valoresPorDefecto(): ValoresFiltros {
  return Object.fromEntries(
    FILTROS_BUSQUEDA.map((filtro) => [filtro.id, filtro.porDefecto]),
  );
}

/**
 * Normaliza lo que venga de la URL o del body: descarta valores desconocidos
 * y completa los que falten con el valor por defecto.
 */
export function leerFiltros(
  crudo: Record<string, string | string[] | undefined>,
): ValoresFiltros {
  return Object.fromEntries(
    FILTROS_BUSQUEDA.map((filtro) => {
      const valor = crudo[filtro.id];
      const texto = Array.isArray(valor) ? valor[0] : valor;
      const valido = filtro.opciones.some((opcion) => opcion.valor === texto);

      return [filtro.id, valido ? (texto as string) : filtro.porDefecto];
    }),
  );
}
