import Anthropic from "@anthropic-ai/sdk";
import type { CriterioRubrica } from "../db";
import { MERCADO_POR_DEFECTO, type Mercado } from "../mercados";
import { traducirError } from "./anthropic";
import {
  ejecutarSeguro,
  leerVariableEntorno,
  type ResultadoCliente,
} from "./types";

const MODELO_POR_DEFECTO = "claude-sonnet-5";
const MAX_BUSQUEDAS = 6;
const MAX_TIENDAS = 5;

export type TiendaEncontrada = {
  nombre: string;
  url: string;
};

export type AnalisisProducto = {
  resumen: string;
  fortalezas: string[];
  debilidades: string[];
  tiendas: TiendaEncontrada[];
};

/**
 * Analiza un producto puntual: Claude busca en la web quien lo esta
 * vendiendo hoy y lo evalua contra los criterios de la rubrica.
 *
 * Tarda entre 10 y 30 segundos porque hace varias busquedas reales.
 */
export function analizarProducto(
  nombre: string,
  rubrica: CriterioRubrica[],
  mercado: Mercado = MERCADO_POR_DEFECTO,
): Promise<ResultadoCliente<AnalisisProducto>> {
  return ejecutarSeguro("analizador.analizarProducto", async () => {
    const apiKey = leerVariableEntorno("ANTHROPIC_API_KEY");
    const modelo = process.env.ANTHROPIC_MODEL || MODELO_POR_DEFECTO;
    const cliente = new Anthropic({ apiKey });

    let respuesta;
    try {
      respuesta = await cliente.messages.create({
        model: modelo,
        max_tokens: 8192,
        tools: [
          {
            type: "web_search_20250305",
            name: "web_search",
            max_uses: MAX_BUSQUEDAS,
          },
        ],
        messages: [
          { role: "user", content: construirPrompt(nombre, rubrica, mercado) },
        ],
      });
    } catch (error) {
      throw new Error(traducirError(error));
    }

    const texto = respuesta.content
      .filter((bloque) => bloque.type === "text")
      .map((bloque) => bloque.text)
      .join("\n")
      .trim();

    if (!texto) {
      throw new Error(
        "Claude no devolvio texto. Puede que la busqueda web no este habilitada en tu cuenta.",
      );
    }

    return parsearAnalisis(texto, mercado);
  });
}

function construirPrompt(
  nombre: string,
  rubrica: CriterioRubrica[],
  mercado: Mercado,
): string {
  const criterios =
    rubrica.length > 0
      ? rubrica
          .map(
            (fila) =>
              `- ${fila.criterio} (peso ${fila.peso}/5): ${fila.descripcion ?? ""}`,
          )
          .join("\n")
      : "- No hay rubrica cargada: evalua con criterios generales de dropshipping.";

  return `Sos un analista de e-commerce especializado en dropshipping. Tengo que decidir si vender este producto:

PRODUCTO: "${nombre}"

MERCADOS OBJETIVO: ${mercado.paises}.${
    mercado.excluirLatam
      ? " El negocio NO vende en Latinoamerica, asi que ignora tiendas y precios de esa region."
      : ""
  }

Usa la busqueda web para averiguar, con datos de hoy:
1. Que productos similares se estan vendiendo mejor ahora mismo en esos mercados y a que precio (en la moneda local de cada uno).
2. Que tiendas online concretas de esos mercados lo estan vendiendo (nombre y URL real, no inventada).
3. Si hay senales de saturacion, estacionalidad o de que el producto ya paso de moda.

Busca en los idiomas de esos mercados, no solo en espanol.

Despues evalua el producto contra estos criterios, que arme analizando contenido de expertos:

${criterios}

Devolve UNICAMENTE un objeto JSON, sin texto antes ni despues, con esta forma exacta:

{
  "resumen": "2 a 4 frases con el veredicto general y si conviene o no venderlo",
  "fortalezas": ["punto concreto 1", "punto concreto 2"],
  "debilidades": ["punto concreto 1", "punto concreto 2"],
  "tiendas": [{"nombre": "Nombre de la tienda", "url": "https://..."}]
}

Reglas:
- Entre 3 y 6 fortalezas y entre 3 y 6 debilidades, cada una en una frase, mencionando el criterio de la rubrica al que responde.
- Se concreto: precios, plazos y numeros reales que hayas encontrado, no generalidades.
- En "tiendas" pone como maximo ${MAX_TIENDAS} entradas, las mas relevantes, y variadas entre los paises del mercado objetivo (no todas del mismo pais). Solo URLs que hayas visto en los resultados de busqueda; si no encontras ninguna, deja la lista vacia.${
    mercado.excluirLatam
      ? "\n- No incluyas tiendas latinoamericanas (Mercado Libre, tiendas .com.ar, .com.mx, etc.)."
      : ""
  }
- Escribi en espanol, directo y sin relleno.`;
}

function parsearAnalisis(respuesta: string, mercado: Mercado): AnalisisProducto {
  const inicio = respuesta.indexOf("{");
  const fin = respuesta.lastIndexOf("}");

  if (inicio === -1 || fin === -1) {
    throw new Error(
      `El modelo no devolvio un JSON valido. Respondio: ${respuesta.slice(0, 200)}`,
    );
  }

  let crudo: Partial<AnalisisProducto>;
  try {
    crudo = JSON.parse(respuesta.slice(inicio, fin + 1)) as Partial<AnalisisProducto>;
  } catch {
    throw new Error("No se pudo interpretar el JSON que devolvio el modelo.");
  }

  const resumen = String(crudo.resumen ?? "").trim();
  if (!resumen) {
    throw new Error("El analisis vino sin resumen.");
  }

  return {
    resumen,
    fortalezas: limpiarLista(crudo.fortalezas),
    debilidades: limpiarLista(crudo.debilidades),
    tiendas: limpiarTiendas(crudo.tiendas, mercado),
  };
}

function limpiarLista(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];

  return valor
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 0);
}

/** Red de seguridad por si el modelo ignora el mercado pedido. */
const DOMINIOS_LATAM =
  /\.(ar|mx|cl|co|pe|uy|bo|py|ec|ve|br)(\/|$|:)|mercadolibre|mercadolivre/i;

function limpiarTiendas(valor: unknown, mercado: Mercado): TiendaEncontrada[] {
  if (!Array.isArray(valor)) return [];

  const vistas = new Set<string>();

  return valor
    .map((item) => item as Partial<TiendaEncontrada>)
    .map((item) => ({
      nombre: String(item?.nombre ?? "").trim(),
      url: String(item?.url ?? "").trim(),
    }))
    .filter((tienda) => tienda.nombre && /^https?:\/\//i.test(tienda.url))
    .filter((tienda) => !mercado.excluirLatam || !DOMINIOS_LATAM.test(tienda.url))
    .filter((tienda) => {
      const dominio = tienda.url.toLowerCase();
      if (vistas.has(dominio)) return false;
      vistas.add(dominio);
      return true;
    })
    .slice(0, MAX_TIENDAS);
}
