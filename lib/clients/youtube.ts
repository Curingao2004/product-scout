import { fetchTranscript, toPlainText } from "youtube-transcript-plus";
import {
  ejecutarSeguro,
  leerVariableEntorno,
  type ResultadoCliente,
} from "./types";

export type VideoYoutube = {
  videoId: string;
  titulo: string;
  canal: string;
  url: string;
  idioma: string;
};

type RespuestaBusqueda = {
  items?: {
    id?: { videoId?: string };
    snippet?: { title?: string; channelTitle?: string };
  }[];
  error?: { message?: string; errors?: { reason?: string }[] };
};

/**
 * Busca videos en YouTube con la Data API v3.
 * Pide solo videos que tengan subtitulos, asi no gastamos tiempo
 * despues intentando transcribir videos que no se pueden.
 */
export function buscarVideos(
  consulta: string,
  opciones: { maxResultados?: number; idioma?: string } = {},
): Promise<ResultadoCliente<VideoYoutube[]>> {
  const { maxResultados = 10, idioma = "es" } = opciones;

  return ejecutarSeguro("youtube.buscarVideos", async () => {
    const apiKey = leerVariableEntorno("YOUTUBE_API_KEY");

    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("q", consulta);
    url.searchParams.set("type", "video");
    url.searchParams.set("videoCaption", "closedCaption");
    url.searchParams.set("relevanceLanguage", idioma);
    url.searchParams.set("maxResults", String(Math.min(maxResultados, 50)));
    url.searchParams.set("key", apiKey);

    const respuesta = await fetch(url);
    const cuerpo = (await respuesta.json()) as RespuestaBusqueda;

    if (!respuesta.ok) {
      const motivo = cuerpo.error?.errors?.[0]?.reason ?? "";
      if (motivo === "quotaExceeded") {
        throw new Error(
          "Se agoto la cuota diaria de la YouTube API (10.000 unidades). Reintenta manana.",
        );
      }
      if (motivo === "keyInvalid" || respuesta.status === 400) {
        throw new Error(
          "La YOUTUBE_API_KEY no es valida. Revisala en .env.local.",
        );
      }
      throw new Error(
        `YouTube respondio ${respuesta.status}: ${cuerpo.error?.message ?? "error desconocido"}`,
      );
    }

    const videos = (cuerpo.items ?? [])
      .filter((item) => item.id?.videoId)
      .map((item) => ({
        videoId: item.id!.videoId!,
        titulo: item.snippet?.title ?? "(sin titulo)",
        canal: item.snippet?.channelTitle ?? "(sin canal)",
        url: `https://www.youtube.com/watch?v=${item.id!.videoId}`,
        idioma,
      }));

    return videos;
  });
}

/**
 * Descarga los subtitulos de un video y los devuelve como texto plano.
 * No necesita API key: lee los subtitulos publicos del video.
 */
export function obtenerTranscripcion(
  videoId: string,
): Promise<ResultadoCliente<string>> {
  return ejecutarSeguro("youtube.obtenerTranscripcion", async () => {
    const segmentos = await fetchTranscript(videoId);
    const texto = toPlainText(segmentos);
    const limpio = decodificarEntidades(texto).replace(/\s+/g, " ").trim();

    if (limpio.length < 500) {
      throw new Error("La transcripcion es demasiado corta para ser util.");
    }

    return limpio;
  });
}

function decodificarEntidades(texto: string): string {
  return texto
    .replace(/&#(\d+);/g, (_, codigo: string) =>
      String.fromCharCode(Number(codigo)),
    )
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}
