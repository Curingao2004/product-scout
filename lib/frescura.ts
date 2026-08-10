/** Dias desde los que un puntaje/senal se considera viejo. */
export const DIAS_FRESCURA = 7;

export type NivelFrescura = "fresco" | "viejo" | "sin_dato";

export function nivelFrescura(fecha: string | null | undefined): NivelFrescura {
  if (!fecha) return "sin_dato";

  const parseada = Date.parse(fecha.replace(" ", "T") + "Z");
  if (Number.isNaN(parseada)) {
    const local = Date.parse(fecha);
    if (Number.isNaN(local)) return "sin_dato";
    return antigüedad(local);
  }

  return antigüedad(parseada);
}

export function etiquetaFrescura(nivel: NivelFrescura): string {
  switch (nivel) {
    case "fresco":
      return `Actualizado en los ultimos ${DIAS_FRESCURA} dias`;
    case "viejo":
      return `Dato con mas de ${DIAS_FRESCURA} dias`;
    case "sin_dato":
      return "Sin fecha de calculo";
  }
}

function antigüedad(ms: number): NivelFrescura {
  const dias = (Date.now() - ms) / (1000 * 60 * 60 * 24);
  if (dias < 0) return "fresco";
  return dias <= DIAS_FRESCURA ? "fresco" : "viejo";
}
