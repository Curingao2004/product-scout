"use client";

import { useEffect, useState } from "react";

/**
 * Anima un numero desde 0 hasta el valor final (~600ms).
 * Solo para cifras enteras de las tarjetas de resumen.
 */
export default function CountUp({
  valor,
  duracion = 600,
  sufijo = "",
}: {
  valor: number;
  duracion?: number;
  sufijo?: string;
}) {
  const [actual, setActual] = useState(0);

  useEffect(() => {
    const objetivo = Math.round(valor);
    if (objetivo <= 0) {
      setActual(0);
      return;
    }

    let cuadro = 0;
    const inicio = performance.now();

    function tick(ahora: number) {
      const progreso = Math.min(1, (ahora - inicio) / duracion);
      // ease-out suave
      const eased = 1 - (1 - progreso) ** 3;
      setActual(Math.round(objetivo * eased));
      if (progreso < 1) {
        cuadro = requestAnimationFrame(tick);
      }
    }

    cuadro = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion]);

  return (
    <span className="num">
      {actual}
      {sufijo}
    </span>
  );
}
