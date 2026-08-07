export type NivelConfianza = "alta" | "media" | "baja";

export type Confianza = {
  nivel: NivelConfianza;
  etiqueta: string;
  motivos: string[];
};

/**
 * Semaforo de confianza de los datos automaticos.
 * No inventa calidad del producto: solo dice que tan completas son las senales.
 */
export function calcularConfianza(entrada: {
  tieneTrends: boolean;
  tieneMeta: boolean;
  volumenBajo: boolean;
  tienePuntaje: boolean;
  cobertura: number | null;
}): Confianza {
  const motivos: string[] = [];

  if (!entrada.tieneTrends) motivos.push("Falta Google Trends");
  else if (entrada.volumenBajo)
    motivos.push("Volumen de busqueda muy bajo (tendencia poco confiable)");

  if (!entrada.tieneMeta) motivos.push("Faltan datos de Meta Ads");
  if (!entrada.tienePuntaje) motivos.push("Todavia no hay puntaje calculado");
  if (entrada.cobertura !== null && entrada.cobertura < 25)
    motivos.push(`Cobertura de rubrica baja (${entrada.cobertura}%)`);

  if (
    entrada.tieneTrends &&
    entrada.tieneMeta &&
    !entrada.volumenBajo &&
    entrada.tienePuntaje &&
    (entrada.cobertura === null || entrada.cobertura >= 25)
  ) {
    return {
      nivel: "alta",
      etiqueta: "Senales completas",
      motivos: ["Trends + Meta Ads disponibles", "Volumen suficiente para leer tendencia"],
    };
  }

  if (entrada.tieneTrends || entrada.tieneMeta || entrada.tienePuntaje) {
    return {
      nivel: "media",
      etiqueta: "Senales parciales",
      motivos:
        motivos.length > 0
          ? motivos
          : ["Hay datos, pero la lectura conviene cruzarla a mano"],
    };
  }

  return {
    nivel: "baja",
    etiqueta: "Poca evidencia",
    motivos:
      motivos.length > 0 ? motivos : ["Todavia no hay senales recolectadas"],
  };
}

export default function SemaforoConfianza({
  confianza,
}: {
  confianza: Confianza;
}) {
  return (
    <div className={`semaforo semaforo-${confianza.nivel}`}>
      <div className="semaforo-cabecera">
        <span className="semaforo-luz" aria-hidden="true" />
        <div>
          <p className="semaforo-etiqueta">Confianza de los datos</p>
          <strong>{confianza.etiqueta}</strong>
        </div>
      </div>
      <ul className="semaforo-motivos">
        {confianza.motivos.map((motivo) => (
          <li key={motivo}>{motivo}</li>
        ))}
      </ul>
    </div>
  );
}
