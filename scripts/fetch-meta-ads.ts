/**
 * Lee la lista de productos del CSV, busca anuncios activos en la Meta Ad
 * Library y guarda las senales de competencia en la tabla senales.
 *
 * Ojo: la Ad Library solo archiva anuncios comerciales entregados en la UE
 * y el Reino Unido. Por eso se consulta por mercados europeos aunque vos
 * vendas en otro lado: sirve como termometro de si el producto se esta
 * anunciando y hace cuanto.
 *
 * Uso:
 *   npm run ads
 *   npm run ads -- --paises=ES,DE,FR
 *   npm run ads -- --pausa=5
 *   npm run ads -- --faltantes
 */
import {
  guardarProductoSiNoExiste,
  reemplazarSenales,
  tieneSenales,
} from "../lib/db";
import { leerProductosCsv } from "../lib/csv";
import {
  buscarAnunciosActivos,
  esErrorDeRateLimit,
  type ResumenAnuncios,
} from "../lib/clients/metaAds";

const FUENTE = "meta_ads";
const PAUSA_POR_DEFECTO_SEG = 3;
const ESPERAS_REINTENTO_SEG = [30, 90];

async function main() {
  const args = process.argv.slice(2);
  const rutaCsv = leerArg(args, "csv") ?? "data/productos.csv";
  const pausaSeg = Number(leerArg(args, "pausa") ?? PAUSA_POR_DEFECTO_SEG);
  const paises = leerArg(args, "paises")
    ?.split(",")
    .map((pais) => pais.trim().toUpperCase())
    .filter(Boolean);

  const filas = leerProductosCsv(rutaCsv);
  if (filas.length === 0) {
    console.error(`El archivo ${rutaCsv} no tiene productos.`);
    process.exit(1);
  }

  const todos = filas.map((fila) =>
    guardarProductoSiNoExiste(fila.nombre, fila.categoria),
  );
  const productos = args.includes("--faltantes")
    ? todos.filter((producto) => !tieneSenales(producto.id, FUENTE))
    : todos;

  if (productos.length === 0) {
    console.log("\nTodos los productos ya tienen datos de Meta Ads.\n");
    return;
  }

  console.log(
    `\n${productos.length} de ${todos.length} productos | mercados: ${(paises ?? ["UE + Reino Unido"]).join(", ")}\n`,
  );

  const resumen: { producto: string; estado: string }[] = [];

  for (const [indice, producto] of productos.entries()) {
    process.stdout.write(
      `[${indice + 1}/${productos.length}] ${producto.nombre}... `,
    );

    const anuncios = await consultarConReintento(producto.nombre, paises);

    if (!anuncios) {
      resumen.push({ producto: producto.nombre, estado: "sin datos" });
    } else {
      guardarSenales(producto.id, anuncios);
      const estado = describir(anuncios);
      console.log(estado);
      resumen.push({ producto: producto.nombre, estado });
    }

    if (indice < productos.length - 1) await pausa(pausaSeg * 1000);
  }

  console.log("\n=== RESUMEN ===");
  for (const fila of resumen) {
    console.log(`  ${fila.producto.padEnd(30)} ${fila.estado}`);
  }
  console.log();
}

async function consultarConReintento(
  termino: string,
  paises: string[] | undefined,
): Promise<ResumenAnuncios | null> {
  for (let intento = 0; ; intento++) {
    const resultado = await buscarAnunciosActivos(termino, { paises });
    if (resultado.ok) return resultado.datos;

    const espera = ESPERAS_REINTENTO_SEG[intento];
    if (!espera || !esErrorDeRateLimit(resultado.error)) {
      console.log(`\n    ${resultado.error}`);
      return null;
    }

    process.stdout.write(`frenado, reintento en ${espera}s... `);
    await pausa(espera * 1000);
  }
}

function describir(anuncios: ResumenAnuncios): string {
  if (anuncios.cantidadAnuncios === 0) {
    return "0 anuncios activos";
  }

  return (
    `${anuncios.cantidadAnuncios} anuncios de ${anuncios.anunciantesUnicos} anunciantes | ` +
    `el mas viejo corre hace ${anuncios.diasCorriendoMax} dias ` +
    `(promedio ${anuncios.diasCorriendoPromedio})`
  );
}

function guardarSenales(productoId: number, anuncios: ResumenAnuncios) {
  reemplazarSenales(productoId, FUENTE, [
    { tipo_dato: "cantidad_anuncios", valor: anuncios.cantidadAnuncios },
    { tipo_dato: "anunciantes_unicos", valor: anuncios.anunciantesUnicos },
    { tipo_dato: "dias_corriendo_max", valor: anuncios.diasCorriendoMax },
    {
      tipo_dato: "dias_corriendo_promedio",
      valor: anuncios.diasCorriendoPromedio,
    },
    { tipo_dato: "fecha_mas_antigua", valor_texto: anuncios.fechaMasAntigua },
    { tipo_dato: "paises", valor_texto: anuncios.paises.join(",") },
    { tipo_dato: "ejemplos", valor_texto: JSON.stringify(anuncios.ejemplos) },
  ]);
}

function leerArg(args: string[], nombre: string): string | undefined {
  return args.find((a) => a.startsWith(`--${nombre}=`))?.split("=")[1];
}

function pausa(ms: number) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

main().catch((error) => {
  console.error("Error en fetch-meta-ads:", error.message ?? error);
  process.exit(1);
});
