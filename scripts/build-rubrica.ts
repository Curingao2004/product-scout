/**
 * Construye la rubrica de "producto ganador" a partir de videos de YouTube
 * y la guarda en la tabla rubrica.
 *
 * Uso:
 *   npm run rubrica
 *   npm run rubrica -- --max=12     (cuantos videos analizar, default 15)
 *   npm run rubrica -- --si         (guardar sin preguntar)
 */
import readline from "node:readline/promises";
import { getDb } from "../lib/db";
import {
  extraerCriteriosRubrica,
  type CriterioExtraido,
  type TranscripcionParaAnalisis,
} from "../lib/clients/anthropic";
import { buscarVideos, obtenerTranscripcion } from "../lib/clients/youtube";

const CONSULTAS = [
  { texto: "como elegir un producto ganador para dropshipping", idioma: "es" },
  { texto: "how to find a winning product for dropshipping", idioma: "en" },
];

const CARACTERES_POR_VIDEO = 12_000;
const PAUSA_ENTRE_VIDEOS_MS = 800;

async function main() {
  const args = process.argv.slice(2);
  const maxVideos = Number(
    args.find((a) => a.startsWith("--max="))?.split("=")[1] ?? 15,
  );
  const guardarSinPreguntar = args.includes("--si");

  console.log(`\nBuscando videos en YouTube (objetivo: ${maxVideos})...\n`);

  const candidatos = await buscarCandidatos(maxVideos);
  if (candidatos.length === 0) {
    console.error("No se encontro ningun video. Revisa la YOUTUBE_API_KEY.");
    process.exit(1);
  }
  console.log(`Videos candidatos con subtitulos: ${candidatos.length}\n`);

  const transcripciones = await descargarTranscripciones(candidatos, maxVideos);
  if (transcripciones.length === 0) {
    console.error("No se pudo bajar ninguna transcripcion.");
    process.exit(1);
  }

  console.log(
    `\nAnalizando ${transcripciones.length} transcripciones con Claude...`,
  );
  const resultado = await extraerCriteriosRubrica(transcripciones);
  if (!resultado.ok) {
    console.error(`\nError: ${resultado.error}`);
    process.exit(1);
  }

  mostrarRubrica(resultado.datos, transcripciones.length);

  if (!guardarSinPreguntar && !(await confirmar())) {
    console.log("No se guardo nada.");
    return;
  }

  guardarRubrica(resultado.datos);
  console.log(`\nGuardados ${resultado.datos.length} criterios en la tabla rubrica.`);
}

async function buscarCandidatos(maxVideos: number) {
  const porConsulta = Math.ceil(maxVideos / CONSULTAS.length) + 5;
  const vistos = new Set<string>();
  const candidatos: { videoId: string; titulo: string; canal: string }[] = [];

  for (const consulta of CONSULTAS) {
    const resultado = await buscarVideos(consulta.texto, {
      maxResultados: porConsulta,
      idioma: consulta.idioma,
    });

    if (!resultado.ok) {
      console.warn(`  Busqueda "${consulta.texto}" fallo: ${resultado.error}`);
      continue;
    }

    for (const video of resultado.datos) {
      if (vistos.has(video.videoId)) continue;
      vistos.add(video.videoId);
      candidatos.push(video);
    }
    console.log(`  [${consulta.idioma}] ${resultado.datos.length} videos`);
  }

  return candidatos;
}

async function descargarTranscripciones(
  candidatos: { videoId: string; titulo: string }[],
  maxVideos: number,
): Promise<TranscripcionParaAnalisis[]> {
  const transcripciones: TranscripcionParaAnalisis[] = [];

  for (const video of candidatos) {
    if (transcripciones.length >= maxVideos) break;

    const resultado = await obtenerTranscripcion(video.videoId);
    if (!resultado.ok) {
      console.log(`  saltado: ${recortar(video.titulo, 55)}`);
      continue;
    }

    transcripciones.push({
      titulo: video.titulo,
      texto: resultado.datos.slice(0, CARACTERES_POR_VIDEO),
    });
    console.log(
      `  ${transcripciones.length}. ${recortar(video.titulo, 55)} (${resultado.datos.length} chars)`,
    );

    await pausa(PAUSA_ENTRE_VIDEOS_MS);
  }

  return transcripciones;
}

function mostrarRubrica(criterios: CriterioExtraido[], cantidadVideos: number) {
  console.log(
    `\n=== RUBRICA PROPUESTA (de ${cantidadVideos} videos) ===\n`,
  );

  const ordenados = [...criterios].sort((a, b) => b.peso - a.peso);
  for (const criterio of ordenados) {
    const barra = "*".repeat(criterio.peso).padEnd(5, " ");
    console.log(`  [${barra}] ${criterio.criterio}`);
    console.log(`           ${criterio.descripcion}\n`);
  }

  const pesoTotal = criterios.reduce((suma, c) => suma + c.peso, 0);
  console.log(`  ${criterios.length} criterios | peso total: ${pesoTotal}\n`);
}

async function confirmar(): Promise<boolean> {
  const db = getDb();
  const { total } = db
    .prepare("SELECT COUNT(*) AS total FROM rubrica")
    .get() as { total: number };

  if (total > 0) {
    console.log(
      `Atencion: ya hay ${total} criterios guardados y se van a reemplazar.`,
    );
  }

  const consola = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const respuesta = await consola.question("Guardar esta rubrica? (s/n) ");
  consola.close();

  return respuesta.trim().toLowerCase().startsWith("s");
}

function guardarRubrica(criterios: CriterioExtraido[]) {
  const db = getDb();
  const insertar = db.prepare(
    "INSERT INTO rubrica (criterio, peso, descripcion) VALUES (?, ?, ?)",
  );

  db.transaction(() => {
    db.prepare("DELETE FROM rubrica").run();
    for (const criterio of criterios) {
      insertar.run(criterio.criterio, criterio.peso, criterio.descripcion);
    }
  })();
}

function recortar(texto: string, largo: number) {
  return texto.length > largo ? `${texto.slice(0, largo - 1)}...` : texto;
}

function pausa(ms: number) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

main().catch((error) => {
  console.error("Error en build-rubrica:", error);
  process.exit(1);
});
