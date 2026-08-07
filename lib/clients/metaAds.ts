import {
  ejecutarSeguro,
  leerVariableEntorno,
  type ResultadoCliente,
} from "./types";

const VERSION_API = "v25.0";

/**
 * La Ad Library solo archiva anuncios COMERCIALES entregados en la Union
 * Europea y el Reino Unido (lo obliga la ley de servicios digitales).
 * En el resto del mundo la API solo devuelve anuncios politicos, asi que
 * pedir por Argentina no sirve para productos: hay que preguntar por
 * mercados europeos y usar eso como termometro de la competencia.
 */
const PAISES_POR_DEFECTO = ["ES", "DE", "FR", "IT", "NL", "PL", "GB"];

const ANUNCIOS_POR_PAGINA = 100;
const MAX_ANUNCIOS_POR_DEFECTO = 300;

export type AnuncioMeta = {
  id: string;
  pagina: string;
  inicio: string;
  diasCorriendo: number;
};

export type ResumenAnuncios = {
  termino: string;
  paises: string[];
  cantidadAnuncios: number;
  anunciantesUnicos: number;
  diasCorriendoMax: number;
  diasCorriendoPromedio: number;
  fechaMasAntigua: string | null;
  /** Los anuncios que llevan mas tiempo corriendo, como muestra. */
  ejemplos: AnuncioMeta[];
};

type RespuestaArchivo = {
  data?: {
    id?: string;
    page_name?: string;
    ad_delivery_start_time?: string;
  }[];
  paging?: { next?: string };
  error?: { code?: number; message?: string };
};

/**
 * Meta responde 613 cuando hay que bajar el ritmo. Es temporal.
 */
export function esErrorDeRateLimit(mensaje: string): boolean {
  return /demasiadas consultas|rate limit|\b613\b/i.test(mensaje);
}

/**
 * Cuenta los anuncios activos que coinciden con el nombre del producto y
 * calcula hace cuanto corre el mas antiguo. Un anuncio que lleva meses
 * al aire es la mejor senal publica de que a alguien le esta funcionando.
 */
export function buscarAnunciosActivos(
  termino: string,
  opciones: { paises?: string[]; maxAnuncios?: number } = {},
): Promise<ResultadoCliente<ResumenAnuncios>> {
  const { paises = PAISES_POR_DEFECTO, maxAnuncios = MAX_ANUNCIOS_POR_DEFECTO } =
    opciones;

  return ejecutarSeguro("metaAds.buscarAnunciosActivos", async () => {
    const token = leerVariableEntorno("META_ACCESS_TOKEN");
    const anuncios = await descargarAnuncios(termino, paises, maxAnuncios, token);

    return resumir(termino, paises, anuncios);
  });
}

async function descargarAnuncios(
  termino: string,
  paises: string[],
  maxAnuncios: number,
  token: string,
): Promise<AnuncioMeta[]> {
  const anuncios: AnuncioMeta[] = [];
  let siguiente: string | undefined = construirUrl(termino, paises, token);

  while (siguiente && anuncios.length < maxAnuncios) {
    const respuesta = await fetch(siguiente);
    const cuerpo = (await respuesta.json()) as RespuestaArchivo;

    if (cuerpo.error || !respuesta.ok) {
      throw new Error(traducirError(cuerpo.error, respuesta.status));
    }

    for (const fila of cuerpo.data ?? []) {
      const anuncio = normalizar(fila);
      if (anuncio) anuncios.push(anuncio);
    }

    siguiente = cuerpo.paging?.next;
  }

  return anuncios.slice(0, maxAnuncios);
}

function construirUrl(
  termino: string,
  paises: string[],
  token: string,
): string {
  const url = new URL(`https://graph.facebook.com/${VERSION_API}/ads_archive`);
  url.searchParams.set("access_token", token);
  url.searchParams.set("search_terms", termino);
  url.searchParams.set("ad_reached_countries", JSON.stringify(paises));
  url.searchParams.set("ad_type", "ALL");
  url.searchParams.set("ad_active_status", "ACTIVE");
  url.searchParams.set("fields", "id,page_name,ad_delivery_start_time");
  url.searchParams.set("limit", String(ANUNCIOS_POR_PAGINA));

  return url.toString();
}

function normalizar(fila: {
  id?: string;
  page_name?: string;
  ad_delivery_start_time?: string;
}): AnuncioMeta | null {
  if (!fila.id || !fila.ad_delivery_start_time) return null;

  const inicio = new Date(fila.ad_delivery_start_time);
  if (Number.isNaN(inicio.getTime())) return null;

  const dias = Math.floor((Date.now() - inicio.getTime()) / 86_400_000);

  return {
    id: fila.id,
    pagina: fila.page_name ?? "(sin nombre)",
    inicio: inicio.toISOString().slice(0, 10),
    diasCorriendo: Math.max(0, dias),
  };
}

function resumir(
  termino: string,
  paises: string[],
  anuncios: AnuncioMeta[],
): ResumenAnuncios {
  if (anuncios.length === 0) {
    return {
      termino,
      paises,
      cantidadAnuncios: 0,
      anunciantesUnicos: 0,
      diasCorriendoMax: 0,
      diasCorriendoPromedio: 0,
      fechaMasAntigua: null,
      ejemplos: [],
    };
  }

  const porAntiguedad = [...anuncios].sort(
    (a, b) => b.diasCorriendo - a.diasCorriendo,
  );
  const sumaDias = anuncios.reduce(
    (suma, anuncio) => suma + anuncio.diasCorriendo,
    0,
  );

  return {
    termino,
    paises,
    cantidadAnuncios: anuncios.length,
    anunciantesUnicos: new Set(anuncios.map((a) => a.pagina)).size,
    diasCorriendoMax: porAntiguedad[0].diasCorriendo,
    diasCorriendoPromedio: Math.round((sumaDias / anuncios.length) * 10) / 10,
    fechaMasAntigua: porAntiguedad[0].inicio,
    ejemplos: porAntiguedad.slice(0, 3),
  };
}

function traducirError(
  error: { code?: number; message?: string } | undefined,
  estadoHttp: number,
): string {
  switch (error?.code) {
    case 190:
      return "El META_ACCESS_TOKEN vencio o no es valido. Genera uno nuevo (duran unos 60 dias).";
    case 613:
      return "Meta pidio bajar el ritmo (demasiadas consultas). Espera unos minutos.";
    case 1357045:
      return "Tu cuenta de Facebook todavia no confirmo identidad para la Ad Library. Completalo en facebook.com/ID y espera la aprobacion.";
    case 100:
      return `Meta rechazo los parametros de la consulta: ${error?.message ?? "revisa paises y termino"}`;
    default:
      return `Meta respondio ${estadoHttp}: ${error?.message ?? "error desconocido"}`;
  }
}
