import type { CriterioRubrica, Producto, Senal } from "./db";

/**
 * De los criterios de la rubrica, estos tres son los unicos que hoy se
 * pueden medir solos con las senales que recolectamos. El resto (margen,
 * calidad, proveedores, etc.) necesita datos que ninguna API nos da, asi
 * que quedan fuera del puntaje automatico y se informan como cobertura.
 */
const DIMENSIONES = [
  {
    clave: "tendencia",
    etiqueta: "Tendencia de busqueda",
    patron: /tendenc|crecimient/i,
    pesoPorDefecto: 4,
  },
  {
    clave: "demanda",
    etiqueta: "Demanda sostenida",
    patron: /volumen|demanda|ventas/i,
    pesoPorDefecto: 5,
  },
  {
    clave: "competencia",
    etiqueta: "Competencia validada",
    patron: /competenc|anunci/i,
    pesoPorDefecto: 4,
  },
] as const;

/** Dias de antiguedad de un anuncio que ya cuentan como maxima validacion. */
const DIAS_ANUNCIO_IDEAL = 180;

export type ItemDesglose = {
  criterio: string;
  peso: number;
  valor: number;
  nota: string;
};

export type ResultadoPuntaje = {
  producto_id: number;
  puntaje: number;
  /** Porcentaje del peso total de la rubrica que se pudo evaluar. */
  cobertura: number;
  desglose: ItemDesglose[];
};

export type DesgloseGuardado = {
  cobertura: number;
  items: ItemDesglose[];
};

type DatosTendencia = {
  direccion?: string;
  cambioPct?: number;
  promedio?: number;
  volumenBajo?: boolean;
};

type DatosCompetencia = {
  cantidadAnuncios?: number;
  diasCorriendoMax?: number;
  anunciantes?: number;
};

/**
 * Combina las senales recolectadas con los pesos de la rubrica y devuelve
 * un puntaje de 0 a 100. Solo promedia las dimensiones que tienen datos:
 * un producto al que le falta Meta Ads igual recibe puntaje, pero con
 * menor cobertura.
 */
export function calcularPuntaje(
  producto: Producto,
  senales: Senal[],
  rubrica: CriterioRubrica[],
): ResultadoPuntaje {
  const tendencia = leerTendencia(senales);
  const competencia = leerCompetencia(senales);

  const evaluaciones = {
    tendencia: evaluarTendencia(tendencia),
    demanda: evaluarDemanda(tendencia),
    competencia: evaluarCompetencia(competencia),
  };

  const desglose: ItemDesglose[] = [];
  let sumaPonderada = 0;
  let sumaPesos = 0;

  for (const dimension of DIMENSIONES) {
    const evaluacion = evaluaciones[dimension.clave];
    if (!evaluacion) continue;

    const criterio = rubrica.find((fila) => dimension.patron.test(fila.criterio));
    const peso = criterio?.peso ?? dimension.pesoPorDefecto;

    desglose.push({
      criterio: criterio?.criterio ?? dimension.etiqueta,
      peso,
      valor: evaluacion.valor,
      nota: evaluacion.nota,
    });

    sumaPonderada += peso * evaluacion.valor;
    sumaPesos += peso;
  }

  if (sumaPesos === 0) {
    throw new Error(
      `"${producto.nombre}" no tiene senales suficientes para puntuar. Corre primero npm run trends.`,
    );
  }

  const pesoTotalRubrica = rubrica.reduce((suma, fila) => suma + fila.peso, 0);
  const cobertura =
    pesoTotalRubrica > 0
      ? redondear((sumaPesos / pesoTotalRubrica) * 100)
      : 100;

  return {
    producto_id: producto.id,
    puntaje: redondear(sumaPonderada / sumaPesos),
    cobertura,
    desglose,
  };
}

function evaluarTendencia(
  datos: DatosTendencia,
): { valor: number; nota: string } | null {
  if (!datos.direccion) return null;

  const cambio = datos.cambioPct ?? 0;
  let valor: number;

  if (datos.direccion === "subiendo") {
    valor = 70 + Math.min(30, cambio / 4);
  } else if (datos.direccion === "bajando") {
    valor = 40 + Math.max(-40, cambio / 2);
  } else {
    valor = 55;
  }

  valor = limitar(valor);
  const signo = cambio > 0 ? "+" : "";
  let nota = `Interes ${datos.direccion} (${signo}${redondear(cambio)}% en el ultimo trimestre).`;

  if (datos.volumenBajo) {
    valor = Math.min(valor, 50);
    nota += " Volumen muy bajo: la direccion no es confiable, puntaje limitado a 50.";
  }

  return { valor: redondear(valor), nota };
}

function evaluarDemanda(
  datos: DatosTendencia,
): { valor: number; nota: string } | null {
  if (datos.promedio === undefined) return null;

  const valor = limitar(datos.promedio);
  const nota =
    `Interes medio de ${redondear(datos.promedio)} sobre 100 respecto de su propio pico. ` +
    "Mide constancia de la demanda, no volumen absoluto de busquedas.";

  return { valor: redondear(valor), nota };
}

function evaluarCompetencia(
  datos: DatosCompetencia,
): { valor: number; nota: string } | null {
  if (datos.cantidadAnuncios === undefined) return null;

  if (datos.cantidadAnuncios === 0) {
    return {
      valor: 0,
      nota: "Sin anuncios activos en los mercados consultados. Puede ser un falso negativo: la Ad Library solo publica anuncios de la UE y el Reino Unido.",
    };
  }

  const dias = datos.diasCorriendoMax ?? 0;
  const antiguedad = limitar((dias / DIAS_ANUNCIO_IDEAL) * 100);
  const cantidad = puntuarCantidad(datos.cantidadAnuncios);
  const valor = limitar(antiguedad * 0.6 + cantidad * 0.4);

  const nota =
    `${datos.cantidadAnuncios} anuncios activos y el mas viejo lleva ${dias} dias al aire. ` +
    "Un anuncio que corre hace meses es la mejor senal de que a alguien le rinde.";

  return { valor: redondear(valor), nota };
}

/** Pocos anuncios: nadie lo valido. Demasiados: mercado saturado. */
function puntuarCantidad(cantidad: number): number {
  if (cantidad <= 5) return 40;
  if (cantidad <= 20) return 70;
  if (cantidad <= 50) return 100;
  return 85;
}

function leerTendencia(senales: Senal[]): DatosTendencia {
  const de = (tipo: string) =>
    senales.find(
      (senal) => senal.fuente === "google_trends" && senal.tipo_dato === tipo,
    );

  return {
    direccion: de("direccion")?.valor_texto ?? undefined,
    cambioPct: de("cambio_pct")?.valor ?? undefined,
    promedio: de("promedio_12m")?.valor ?? undefined,
    volumenBajo: de("volumen_bajo")?.valor_texto === "si",
  };
}

function leerCompetencia(senales: Senal[]): DatosCompetencia {
  const de = (tipo: string) =>
    senales.find(
      (senal) => senal.fuente === "meta_ads" && senal.tipo_dato === tipo,
    );

  return {
    cantidadAnuncios: de("cantidad_anuncios")?.valor ?? undefined,
    diasCorriendoMax: de("dias_corriendo_max")?.valor ?? undefined,
    anunciantes: de("anunciantes_unicos")?.valor ?? undefined,
  };
}

function limitar(valor: number): number {
  return Math.min(100, Math.max(0, valor));
}

function redondear(valor: number): number {
  return Math.round(valor * 10) / 10;
}
