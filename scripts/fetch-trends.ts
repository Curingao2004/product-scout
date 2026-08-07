/**
 * Lee una lista de productos desde un CSV, consulta Google Trends para
 * cada uno y guarda las senales de demanda en la tabla senales.
 *
 * Uso:
 *   npm run trends
 *   npm run trends -- --csv=data/productos.csv
 *   npm run trends -- --geo=MX --pausa=20
 *   npm run trends -- --faltantes   (solo los que todavia no tienen datos)
 */
import { guardarProductoSiNoExiste, reemplazarSenales, tieneSenales } from "../lib/db";
import { leerProductosCsv } from "../lib/csv";
import {
  esErrorDeThrottling,
  obtenerTendencia,
  type TendenciaBusqueda,
} from "../lib/clients/trends";

const FUENTE = "google_trends";
const PAUSA_POR_DEFECTO_SEG = 12;
/** Esperas crecientes cuando Google Trends nos frena. */
const ESPERAS_REINTENTO_SEG = [20, 45, 90];

async function main() {
  const args = process.argv.slice(2);
  const rutaCsv = leerArg(args, "csv") ?? "data/productos.csv";
  const geo = leerArg(args, "geo") ?? "AR";
  const pausaSeg = Number(leerArg(args, "pausa") ?? PAUSA_POR_DEFECTO_SEG);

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
    console.log("\nTodos los productos ya tienen datos de tendencia.\n");
    return;
  }

  console.log(
    `\n${productos.length} de ${todos.length} productos | pais: ${geo} | pausa: ${pausaSeg}s entre consultas\n`,
  );

  const resumen: { producto: string; estado: string }[] = [];

  for (const [indice, producto] of productos.entries()) {
    process.stdout.write(
      `[${indice + 1}/${productos.length}] ${producto.nombre}... `,
    );

    const tendencia = await consultarConReintento(producto.nombre, geo);

    if (!tendencia) {
      console.log("sin datos");
      resumen.push({ producto: producto.nombre, estado: "sin datos" });
    } else {
      guardarSenales(producto.id, tendencia, geo);
      const signo = tendencia.cambioPct > 0 ? "+" : "";
      const aviso = tendencia.volumenBajo ? " [volumen bajo, poco confiable]" : "";
      console.log(
        `${tendencia.direccion} (${signo}${tendencia.cambioPct}%, interes medio ${tendencia.promedio})${aviso}`,
      );
      resumen.push({
        producto: producto.nombre,
        estado: `${tendencia.direccion} ${signo}${tendencia.cambioPct}%${aviso}`,
      });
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
  geo: string,
): Promise<TendenciaBusqueda | null> {
  for (let intento = 0; ; intento++) {
    const resultado = await obtenerTendencia(termino, { geo });
    if (resultado.ok) return resultado.datos;

    const espera = ESPERAS_REINTENTO_SEG[intento];
    if (!espera || !esErrorDeThrottling(resultado.error)) {
      console.log(`\n    ${resultado.error}`);
      return null;
    }

    process.stdout.write(`frenado, reintento en ${espera}s... `);
    await pausa(espera * 1000);
  }
}

function guardarSenales(
  productoId: number,
  tendencia: TendenciaBusqueda,
  geo: string,
) {
  reemplazarSenales(productoId, FUENTE, [
    { tipo_dato: "direccion", valor_texto: tendencia.direccion },
    { tipo_dato: "cambio_pct", valor: tendencia.cambioPct },
    { tipo_dato: "promedio_12m", valor: tendencia.promedio },
    { tipo_dato: "geo", valor_texto: geo },
    { tipo_dato: "volumen_bajo", valor_texto: tendencia.volumenBajo ? "si" : "no" },
    { tipo_dato: "serie_12m", valor_texto: JSON.stringify(tendencia.puntos) },
  ]);
}

function leerArg(args: string[], nombre: string): string | undefined {
  return args.find((a) => a.startsWith(`--${nombre}=`))?.split("=")[1];
}

function pausa(ms: number) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

main().catch((error) => {
  console.error("Error en fetch-trends:", error.message ?? error);
  process.exit(1);
});
