import fs from "node:fs";
import path from "node:path";

export type FilaProducto = {
  nombre: string;
  categoria: string | null;
};

/**
 * Lee la lista de productos candidatos. Espera una columna "nombre" y otra
 * opcional "categoria". Ignora lineas vacias y comentarios con #.
 */
export function leerProductosCsv(ruta: string): FilaProducto[] {
  const rutaAbsoluta = path.resolve(process.cwd(), ruta);

  if (!fs.existsSync(rutaAbsoluta)) {
    throw new Error(
      `No existe el archivo ${ruta}. Crea un CSV con una columna 'nombre' y otra 'categoria'.`,
    );
  }

  const lineas = fs
    .readFileSync(rutaAbsoluta, "utf8")
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter((linea) => linea && !linea.startsWith("#"));

  const filas: FilaProducto[] = [];

  for (const [indice, linea] of lineas.entries()) {
    const campos = separarCampos(linea);
    const nombre = campos[0]?.trim();
    if (!nombre) continue;

    const esEncabezado =
      indice === 0 &&
      ["nombre", "producto", "name"].includes(nombre.toLowerCase());
    if (esEncabezado) continue;

    filas.push({ nombre, categoria: campos[1]?.trim() || null });
  }

  return filas;
}

/** Separa por comas respetando los campos entre comillas dobles. */
function separarCampos(linea: string): string[] {
  const campos: string[] = [];
  let actual = "";
  let entreComillas = false;

  for (const caracter of linea) {
    if (caracter === '"') {
      entreComillas = !entreComillas;
    } else if (caracter === "," && !entreComillas) {
      campos.push(actual);
      actual = "";
    } else {
      actual += caracter;
    }
  }
  campos.push(actual);

  return campos;
}
