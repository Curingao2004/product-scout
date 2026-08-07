import trendsModule from "@alkalisummer/google-trends-js";
import { ejecutarSeguro, type ResultadoCliente } from "./types";

// La libreria es CommonJS: segun como se cargue, la instancia queda en
// .default o en el propio modulo.
const api =
  (trendsModule as unknown as { default?: typeof trendsModule }).default ??
  trendsModule;

/** Cambio porcentual a partir del cual dejamos de considerarla estable. */
const UMBRAL_CAMBIO_PCT = 15;

/**
 * Google Trends normaliza el interes de 0 a 100. Por debajo de este
 * promedio la serie es casi toda ceros y la tendencia es puro ruido.
 */
const UMBRAL_VOLUMEN_BAJO = 5;

export type PuntoTendencia = {
  fecha: string;
  valor: number;
};

export type DireccionTendencia = "subiendo" | "estable" | "bajando";

export type TendenciaBusqueda = {
  termino: string;
  direccion: DireccionTendencia;
  cambioPct: number;
  promedio: number;
  /** true cuando el interes es tan bajo que la direccion no es confiable. */
  volumenBajo: boolean;
  puntos: PuntoTendencia[];
};

/**
 * Google Trends no es una API oficial: cuando la consultamos muy seguido
 * corta la respuesta a la mitad en vez de devolver un 429 limpio.
 * Ambos casos se resuelven igual, esperando y reintentando.
 */
export function esErrorDeThrottling(mensaje: string): boolean {
  return /429|too many|failed to parse|exceso de pedidos/i.test(mensaje);
}

/**
 * Trae el interes de busqueda de los ultimos 12 meses y calcula si la
 * tendencia esta subiendo, estable o bajando.
 *
 * Ojo: Google Trends no es una API oficial. Si se consulta muy seguido
 * responde 429 (demasiadas consultas). Los scripts pausan entre producto
 * y producto por ese motivo.
 */
export function obtenerTendencia(
  termino: string,
  opciones: { geo?: string; hl?: string } = {},
): Promise<ResultadoCliente<TendenciaBusqueda>> {
  const { geo = "AR", hl = "es" } = opciones;

  return ejecutarSeguro("trends.obtenerTendencia", async () => {
    const respuesta = await api.interestOverTime({
      keyword: termino,
      geo,
      period: "today 12-m",
      hl,
    });

    if (respuesta.error) {
      throw new Error(traducirError(respuesta.error));
    }

    const puntos = normalizarPuntos(respuesta.data);
    if (puntos.length === 0) {
      throw new Error(
        `Google Trends no tiene datos suficientes para "${termino}" en ${geo}. ` +
          "Suele pasar con terminos de bajo volumen o mal escritos.",
      );
    }

    const { direccion, cambioPct } = calcularDireccion(puntos);
    const promedio =
      puntos.reduce((suma, punto) => suma + punto.valor, 0) / puntos.length;

    return {
      termino,
      direccion,
      cambioPct: redondear(cambioPct),
      promedio: redondear(promedio),
      volumenBajo: promedio < UMBRAL_VOLUMEN_BAJO,
      puntos,
    };
  });
}

function normalizarPuntos(data: unknown): PuntoTendencia[] {
  const datos = data as
    | { dates?: (Date | string)[]; values?: number[][] }
    | undefined;

  if (!datos?.dates || !datos.values) return [];

  return datos.dates
    .map((fecha, indice) => ({
      fecha: new Date(fecha).toISOString().slice(0, 10),
      valor: Number(datos.values![indice]?.[0] ?? 0),
    }))
    .filter((punto) => Number.isFinite(punto.valor));
}

/**
 * Compara el promedio del tramo mas reciente contra el tramo inmediatamente
 * anterior (un cuarto de la serie cada uno, tipicamente 3 meses).
 */
function calcularDireccion(puntos: PuntoTendencia[]): {
  direccion: DireccionTendencia;
  cambioPct: number;
} {
  const ventana = Math.max(4, Math.floor(puntos.length / 4));

  if (puntos.length < ventana * 2) {
    return { direccion: "estable", cambioPct: 0 };
  }

  const reciente = promediar(puntos.slice(-ventana));
  const anterior = promediar(puntos.slice(-ventana * 2, -ventana));

  if (anterior === 0) {
    return reciente > 0
      ? { direccion: "subiendo", cambioPct: 100 }
      : { direccion: "estable", cambioPct: 0 };
  }

  const cambioPct = ((reciente - anterior) / anterior) * 100;

  if (cambioPct > UMBRAL_CAMBIO_PCT) return { direccion: "subiendo", cambioPct };
  if (cambioPct < -UMBRAL_CAMBIO_PCT) return { direccion: "bajando", cambioPct };
  return { direccion: "estable", cambioPct };
}

function promediar(puntos: PuntoTendencia[]): number {
  if (puntos.length === 0) return 0;
  return puntos.reduce((suma, punto) => suma + punto.valor, 0) / puntos.length;
}

function redondear(valor: number): number {
  return Math.round(valor * 10) / 10;
}

function traducirError(error: unknown): string {
  const mensaje =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error);

  if (esErrorDeThrottling(mensaje)) {
    return "Google Trends corto la respuesta por exceso de pedidos. Espera unos minutos y reintenta.";
  }

  return `Google Trends fallo: ${mensaje}`;
}
