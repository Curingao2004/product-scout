import type { FilaDashboard } from "./db";
import type { DesgloseGuardado } from "./scoring";

export type BandejaId =
  | "todos"
  | "favoritos"
  | "top"
  | "subiendo"
  | "revisar"
  | "descartados";

export const BANDEJAS: {
  id: BandejaId;
  etiqueta: string;
  nota: string;
}[] = [
  {
    id: "todos",
    etiqueta: "Todos",
    nota: "Lista completa de productos, activos y descartados.",
  },
  {
    id: "favoritos",
    etiqueta: "Favoritos",
    nota: "Productos que pineaste para seguimiento rapido.",
  },
  {
    id: "top",
    etiqueta: "Top oportunidades",
    nota: "Puntaje alto, senales usables. Prioridad para mirar hoy.",
  },
  {
    id: "subiendo",
    etiqueta: "Subiendo",
    nota: "Interes de busqueda en alza segun Trends.",
  },
  {
    id: "revisar",
    etiqueta: "Revisar",
    nota: "Faltan datos, volumen bajo o tendencia a la baja.",
  },
  {
    id: "descartados",
    etiqueta: "Descartados",
    nota: "Productos que marcaste como fuera de juego.",
  },
];

/** Umbral minimo para entrar en "Top oportunidades". */
export const UMBRAL_TOP = 65;

export function filtrarBandeja(
  filas: FilaDashboard[],
  bandeja: BandejaId,
): FilaDashboard[] {
  return filas.filter((fila) => perteneceABandeja(fila, bandeja));
}

/** Arranca en Todos. */
export function elegirBandejaInicial(_filas: FilaDashboard[]): BandejaId {
  return "todos";
}

export function contarBandejas(
  filas: FilaDashboard[],
): Record<BandejaId, number> {
  return {
    todos: filtrarBandeja(filas, "todos").length,
    favoritos: filtrarBandeja(filas, "favoritos").length,
    top: filtrarBandeja(filas, "top").length,
    subiendo: filtrarBandeja(filas, "subiendo").length,
    revisar: filtrarBandeja(filas, "revisar").length,
    descartados: filtrarBandeja(filas, "descartados").length,
  };
}

export function perteneceABandeja(
  fila: FilaDashboard,
  bandeja: BandejaId,
): boolean {
  const activo = fila.activo !== 0;
  const favorito = fila.favorito !== 0;

  switch (bandeja) {
    case "todos":
      return true;
    case "favoritos":
      return favorito;
    case "descartados":
      return !activo;
    case "top":
      return (
        activo &&
        fila.puntaje !== null &&
        fila.puntaje >= UMBRAL_TOP &&
        fila.volumen_bajo !== "si" &&
        fila.direccion !== "bajando"
      );
    case "subiendo":
      return activo && fila.direccion === "subiendo";
    case "revisar":
      return activo && necesitaRevision(fila);
  }
}

function necesitaRevision(fila: FilaDashboard): boolean {
  if (fila.puntaje === null) return true;
  if (fila.volumen_bajo === "si") return true;
  if (!fila.direccion) return true;
  if (fila.direccion === "bajando") return true;
  if (fila.cantidad_anuncios === null) return true;

  const cobertura = leerCobertura(fila.desglose_json);
  if (cobertura !== null && cobertura < 25) return true;

  return false;
}

function leerCobertura(desgloseJson: string | null): number | null {
  if (!desgloseJson) return null;
  try {
    return (JSON.parse(desgloseJson) as DesgloseGuardado).cobertura ?? null;
  } catch {
    return null;
  }
}
