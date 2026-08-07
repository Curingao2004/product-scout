import Anthropic from "@anthropic-ai/sdk";
import {
  ejecutarSeguro,
  leerVariableEntorno,
  type ResultadoCliente,
} from "./types";

const MODELO_POR_DEFECTO = "claude-sonnet-5";

export type CriterioExtraido = {
  criterio: string;
  peso: number;
  descripcion: string;
};

export type TranscripcionParaAnalisis = {
  titulo: string;
  texto: string;
};

/**
 * Manda un prompt al modelo y devuelve el texto de respuesta.
 */
export function completar(
  prompt: string,
  maxTokens = 4096,
): Promise<ResultadoCliente<string>> {
  return ejecutarSeguro("anthropic.completar", async () => {
    const apiKey = leerVariableEntorno("ANTHROPIC_API_KEY");
    const modelo = process.env.ANTHROPIC_MODEL || MODELO_POR_DEFECTO;
    const cliente = new Anthropic({ apiKey });

    try {
      const respuesta = await cliente.messages.create({
        model: modelo,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: prompt }],
      });

      return respuesta.content
        .filter((bloque) => bloque.type === "text")
        .map((bloque) => bloque.text)
        .join("\n")
        .trim();
    } catch (error) {
      throw new Error(traducirError(error));
    }
  });
}

/**
 * Le pasa las transcripciones a Claude y le pide que extraiga los
 * criterios de "producto ganador" que se repiten entre los videos.
 */
export function extraerCriteriosRubrica(
  transcripciones: TranscripcionParaAnalisis[],
): Promise<ResultadoCliente<CriterioExtraido[]>> {
  return ejecutarSeguro("anthropic.extraerCriteriosRubrica", async () => {
    if (transcripciones.length === 0) {
      throw new Error("No hay transcripciones para analizar.");
    }

    const resultado = await completar(construirPrompt(transcripciones), 4096);
    if (!resultado.ok) throw new Error(resultado.error);

    return parsearCriterios(resultado.datos);
  });
}

function construirPrompt(
  transcripciones: TranscripcionParaAnalisis[],
): string {
  const bloques = transcripciones
    .map(
      (t, indice) =>
        `<video indice="${indice + 1}" titulo="${t.titulo.replace(/"/g, "'")}">\n${t.texto}\n</video>`,
    )
    .join("\n\n");

  return `Sos un analista de e-commerce. Abajo hay transcripciones de ${transcripciones.length} videos de YouTube sobre como elegir un producto ganador para dropshipping.

${bloques}

Tu tarea: extraer los criterios que SE REPITEN entre varios videos para evaluar si un producto es ganador.

Reglas:
- Devolve entre 8 y 12 criterios.
- Un criterio por idea. Nada de criterios que se solapen entre si.
- Ignora las ideas que aparecen en un solo video.
- El "peso" va de 1 a 5, donde 5 es un criterio mencionado en casi todos los videos o presentado como decisivo, y 1 es un criterio marginal.
- El campo "criterio" es un nombre corto en espanol (maximo 6 palabras).
- El campo "descripcion" explica en una o dos frases como se evalua ese criterio en un producto concreto.

Responde UNICAMENTE con un array JSON, sin texto antes ni despues, con esta forma exacta:
[{"criterio": "...", "peso": 4, "descripcion": "..."}]`;
}

function parsearCriterios(respuesta: string): CriterioExtraido[] {
  const inicio = respuesta.indexOf("[");
  const fin = respuesta.lastIndexOf("]");

  if (inicio === -1 || fin === -1) {
    throw new Error(
      `El modelo no devolvio un JSON valido. Respondio: ${respuesta.slice(0, 200)}`,
    );
  }

  let crudo: unknown;
  try {
    crudo = JSON.parse(respuesta.slice(inicio, fin + 1));
  } catch {
    throw new Error("No se pudo interpretar el JSON que devolvio el modelo.");
  }

  if (!Array.isArray(crudo)) {
    throw new Error("El modelo no devolvio una lista de criterios.");
  }

  const criterios = crudo
    .map((item) => item as Partial<CriterioExtraido>)
    .filter((item) => typeof item.criterio === "string" && item.criterio.trim())
    .map((item) => ({
      criterio: item.criterio!.trim(),
      peso: Math.min(5, Math.max(1, Math.round(Number(item.peso) || 3))),
      descripcion: String(item.descripcion ?? "").trim(),
    }));

  if (criterios.length === 0) {
    throw new Error("El modelo no devolvio ningun criterio utilizable.");
  }

  return criterios;
}

export function traducirError(error: unknown): string {
  if (error instanceof Anthropic.APIError) {
    if (error.status === 401) {
      return "La ANTHROPIC_API_KEY no es valida. Revisala en .env.local.";
    }
    if (error.status === 400 && /credit/i.test(error.message)) {
      return "La cuenta de Anthropic no tiene creditos. Cargar saldo en console.anthropic.com.";
    }
    if (error.status === 429) {
      return "Anthropic pidio esperar (limite de velocidad). Reintenta en unos minutos.";
    }
    if (error.status && error.status >= 500) {
      return "La API de Anthropic esta caida temporalmente. Reintenta mas tarde.";
    }
    return `Anthropic respondio ${error.status}: ${error.message}`;
  }

  return error instanceof Error ? error.message : String(error);
}
