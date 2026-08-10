"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const STORAGE_KEY = "product-scout-onboarding-v1";

const PASOS = [
  {
    titulo: "Conecta tus senales",
    texto:
      "En Configuracion ves que claves estan listas. Meta Ads es opcional; Trends y el score ya desbloquean la bandeja.",
    cta: { href: "/configuracion", etiqueta: "Abrir Configuracion" },
  },
  {
    titulo: "Analiza o carga productos",
    texto:
      "Usa Analizar para un producto nuevo (gasta API) o trabaja con los que ya estan en la base.",
    cta: { href: "/analizar", etiqueta: "Ir a Analizar" },
  },
  {
    titulo: "Decide desde la bandeja",
    texto:
      "Top · Subiendo · Revisar · Descartados. Compara 2–4 productos y descarta los que no sirven.",
    cta: { href: "/dashboard", etiqueta: "Ver Dashboard" },
  },
] as const;

export default function Onboarding() {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") return;
      setAbierto(true);
    } catch {
      // localStorage bloqueado: no molestamos
    }
  }, []);

  function cerrar() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setAbierto(false);
  }

  if (!abierto) return null;

  const actual = PASOS[paso];
  const esUltimo = paso === PASOS.length - 1;

  return (
    <div className="onboarding-capa" role="dialog" aria-modal="true" aria-labelledby="onboarding-titulo">
      <div className="onboarding-tarjeta">
        <p className="onboarding-paso num">
          {paso + 1} / {PASOS.length}
        </p>
        <h2 id="onboarding-titulo">{actual.titulo}</h2>
        <p className="onboarding-texto">{actual.texto}</p>

        <div className="onboarding-puntos" aria-hidden="true">
          {PASOS.map((_, i) => (
            <span
              key={PASOS[i].titulo}
              className={`onboarding-punto ${i === paso ? "activo" : ""} ${i < paso ? "hecho" : ""}`}
            />
          ))}
        </div>

        <div className="onboarding-acciones">
          <button type="button" className="boton-texto" onClick={cerrar}>
            Saltar
          </button>
          <div className="onboarding-derecha">
            <Link href={actual.cta.href} className="enlace" onClick={cerrar}>
              {actual.cta.etiqueta} →
            </Link>
            {esUltimo ? (
              <button type="button" className="boton" onClick={cerrar}>
                Empezar
              </button>
            ) : (
              <button
                type="button"
                className="boton"
                onClick={() => setPaso((p) => p + 1)}
              >
                Siguiente
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
