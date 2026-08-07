/**
 * Calcula el puntaje final de cada producto combinando las senales
 * recolectadas con los pesos de la rubrica, y lo guarda en la tabla
 * puntajes.
 *
 * Uso: npm run score
 */
import {
  getDb,
  guardarPuntaje,
  type CriterioRubrica,
  type Producto,
  type Senal,
} from "../lib/db";
import { calcularPuntaje } from "../lib/scoring";

async function main() {
  const db = getDb();
  const productos = db
    .prepare("SELECT * FROM productos WHERE activo = 1")
    .all() as Producto[];
  const rubrica = db.prepare("SELECT * FROM rubrica").all() as CriterioRubrica[];

  if (rubrica.length === 0) {
    console.error("La rubrica esta vacia. Corre primero: npm run rubrica");
    process.exit(1);
  }

  console.log(
    `\n${productos.length} productos | ${rubrica.length} criterios de rubrica\n`,
  );

  const calculados: { nombre: string; puntaje: number; cobertura: number }[] = [];

  for (const producto of productos) {
    const senales = db
      .prepare("SELECT * FROM senales WHERE producto_id = ?")
      .all(producto.id) as Senal[];

    try {
      const resultado = calcularPuntaje(producto, senales, rubrica);
      guardarPuntaje(
        producto.id,
        resultado.puntaje,
        JSON.stringify({
          cobertura: resultado.cobertura,
          items: resultado.desglose,
        }),
      );
      calculados.push({
        nombre: producto.nombre,
        puntaje: resultado.puntaje,
        cobertura: resultado.cobertura,
      });
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      console.log(`  ${producto.nombre}: ${detalle}`);
    }
  }

  calculados.sort((a, b) => b.puntaje - a.puntaje);

  console.log("=== RANKING ===\n");
  for (const [indice, fila] of calculados.entries()) {
    const barra = "#".repeat(Math.round(fila.puntaje / 5)).padEnd(20, ".");
    console.log(
      `  ${String(indice + 1).padStart(2)}. ${fila.nombre.padEnd(26)} ${String(fila.puntaje).padStart(5)}  ${barra}  (rubrica evaluada: ${fila.cobertura}%)`,
    );
  }
  console.log();
}

main().catch((error) => {
  console.error("Error en compute-scores:", error.message ?? error);
  process.exit(1);
});
