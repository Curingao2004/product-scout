/**
 * Dial de senal: arco de 270 grados que representa un puntaje de 0 a 100.
 * El color indica la fuerza de la senal, no solo el numero.
 *
 * pathLength="100" normaliza el largo del arco, asi el dasharray se puede
 * escribir directo en unidades de puntaje.
 */

const ARCO = "M 8.69 31.31 A 16 16 0 1 1 31.31 31.31";

type Tamano = "chico" | "grande";

export default function DialSenal({
  valor,
  tamano = "chico",
}: {
  valor: number | null;
  tamano?: Tamano;
}) {
  const fuerza = clasificar(valor);
  const relleno = valor === null ? 0 : Math.min(100, Math.max(0, valor));

  return (
    <span
      className={`dial dial-${tamano} dial-${fuerza}`}
      role="img"
      aria-label={valor === null ? "Sin puntaje" : `Puntaje ${valor} de 100`}
    >
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path className="dial-pista" d={ARCO} pathLength={100} />
        {valor !== null && (
          <path
            className="dial-relleno"
            d={ARCO}
            pathLength={100}
            strokeDasharray={`${relleno} 100`}
          />
        )}
      </svg>
      <span className="dial-numero">
        {valor === null ? "–" : Math.round(valor)}
      </span>
    </span>
  );
}

/** Bandas de fuerza de senal, con los mismos cortes que usa la tabla. */
function clasificar(valor: number | null): "vacia" | "debil" | "media" | "fuerte" {
  if (valor === null) return "vacia";
  if (valor >= 70) return "fuerte";
  if (valor >= 40) return "media";
  return "debil";
}
