import type { AnalisisHistorial } from "./db";
import { buscarMercado } from "./mercados";
import type { DatosResultadoAnalisis, TiendaAnalisis } from "@/components/ResultadoAnalisis";

/** Parsea una fila de la tabla analisis para el componente de resultado. */
export function analisisADatosUI(
  fila: AnalisisHistorial,
  opciones?: { criteriosUsados?: number; urlActualizar?: string },
): DatosResultadoAnalisis {
  return {
    producto: { id: fila.producto_id, nombre: fila.nombre },
    resumen: fila.resumen ?? "",
    fortalezas: parseLista(fila.fortalezas_json),
    debilidades: parseLista(fila.debilidades_json),
    tiendas: parseTiendas(fila.tiendas_json),
    mercadoEtiqueta: buscarMercado(fila.mercado).etiqueta,
    criteriosUsados: opciones?.criteriosUsados,
    fecha: fila.fecha,
    desdeCache: true,
    urlActualizar: opciones?.urlActualizar,
  };
}

function parseLista(json: string | null): string[] {
  if (!json) return [];
  try {
    const valor = JSON.parse(json) as unknown;
    return Array.isArray(valor)
      ? valor.map((item) => String(item)).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function parseTiendas(json: string | null): TiendaAnalisis[] {
  if (!json) return [];
  try {
    const valor = JSON.parse(json) as unknown;
    if (!Array.isArray(valor)) return [];
    return valor
      .map((item) => item as Partial<TiendaAnalisis>)
      .map((item) => ({
        nombre: String(item.nombre ?? "").trim(),
        url: String(item.url ?? "").trim(),
      }))
      .filter((tienda) => tienda.nombre && tienda.url);
  } catch {
    return [];
  }
}
