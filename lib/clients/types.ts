/**
 * Contrato comun de todos los clientes de APIs externas.
 *
 * Ningun cliente lanza excepciones hacia afuera: siempre devuelve
 * { ok: true, datos } o { ok: false, error } para que un script pueda
 * seguir con el resto de los productos aunque una API falle.
 */
export type ResultadoCliente<T> =
  | { ok: true; datos: T }
  | { ok: false; error: string };

export async function ejecutarSeguro<T>(
  etiqueta: string,
  operacion: () => Promise<T>,
): Promise<ResultadoCliente<T>> {
  try {
    return { ok: true, datos: await operacion() };
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `[${etiqueta}] ${detalle}` };
  }
}

export function leerVariableEntorno(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(
      `Falta la variable ${nombre}. Copiala en .env.local (ver .env.example).`,
    );
  }
  return valor;
}
