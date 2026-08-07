/**
 * Mercados sobre los que se puede pedir un analisis. El campo `paises` es el
 * texto que se le pasa al prompt, asi que conviene que sea explicito.
 */
export type Mercado = {
  id: string;
  etiqueta: string;
  paises: string;
  /** Si el mercado no incluye Latinoamerica, se descartan esas tiendas. */
  excluirLatam: boolean;
};

export const MERCADOS: Mercado[] = [
  {
    id: "us-eu",
    etiqueta: "Estados Unidos y Europa",
    paises: "Estados Unidos, Espana, Alemania, Francia, Italia y Reino Unido",
    excluirLatam: true,
  },
  {
    id: "us",
    etiqueta: "Estados Unidos",
    paises: "Estados Unidos",
    excluirLatam: true,
  },
  {
    id: "eu",
    etiqueta: "Europa",
    paises: "Espana, Alemania, Francia, Italia, Paises Bajos y Reino Unido",
    excluirLatam: true,
  },
  {
    id: "es",
    etiqueta: "Espana",
    paises: "Espana",
    excluirLatam: true,
  },
  {
    id: "uk",
    etiqueta: "Reino Unido",
    paises: "Reino Unido",
    excluirLatam: true,
  },
  {
    id: "latam",
    etiqueta: "Latinoamerica",
    paises: "Argentina, Mexico, Chile, Colombia y Uruguay",
    excluirLatam: false,
  },
  {
    id: "global",
    etiqueta: "Global",
    paises: "los principales mercados de e-commerce del mundo",
    excluirLatam: false,
  },
];

export const MERCADO_POR_DEFECTO = MERCADOS[0];

/** Devuelve el mercado pedido, o el de por defecto si el id no existe. */
export function buscarMercado(id: string | null | undefined): Mercado {
  return MERCADOS.find((mercado) => mercado.id === id) ?? MERCADO_POR_DEFECTO;
}
