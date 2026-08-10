import Link from "next/link";
import type { FilaDashboard } from "@/lib/db";

type Paso = {
  id: string;
  titulo: string;
  detalle: string;
  hecho: boolean;
  cta?: { href: string; etiqueta: string };
  comando?: string;
};

/**
 * Checklist accionable cuando faltan senales o puntajes.
 * No inventa datos: solo mira lo que ya hay en el dashboard.
 */
export default function PasosSenales({
  filas,
  metaConfigurada,
}: {
  filas: FilaDashboard[];
  metaConfigurada: boolean;
}) {
  const activos = filas.filter((fila) => fila.activo !== 0);
  const conTrends = activos.some((fila) => Boolean(fila.direccion));
  const conMeta = activos.some((fila) => fila.cantidad_anuncios !== null);
  const conPuntaje = activos.some((fila) => fila.puntaje !== null);

  const pasos: Paso[] = [
    {
      id: "productos",
      titulo: "Tener productos activos",
      detalle:
        activos.length > 0
          ? `${activos.length} en la bandeja.`
          : "Analiza un producto o importa filas a la base.",
      hecho: activos.length > 0,
      cta: { href: "/analizar", etiqueta: "Ir a Analizar" },
    },
    {
      id: "trends",
      titulo: "Recolectar Google Trends",
      detalle: conTrends
        ? "Hay interes de busqueda cargado."
        : "Sin Trends no hay tendencia ni top confiable.",
      hecho: conTrends,
      comando: "npm run trends",
    },
    {
      id: "meta",
      titulo: "Recolectar Meta Ads",
      detalle: !metaConfigurada
        ? "Falta META_ACCESS_TOKEN en .env.local."
        : conMeta
          ? "Hay anuncios activos cargados."
          : "Token listo, falta correr la recoleccion.",
      hecho: conMeta,
      cta: !metaConfigurada
        ? { href: "/configuracion", etiqueta: "Ver Configuracion" }
        : undefined,
      comando: metaConfigurada && !conMeta ? "npm run ads" : undefined,
    },
    {
      id: "score",
      titulo: "Calcular puntajes",
      detalle: conPuntaje
        ? "Hay puntajes para ordenar la bandeja."
        : "Con Trends (y Meta si podes) corre el score.",
      hecho: conPuntaje,
      comando: "npm run score",
    },
  ];

  const pendientes = pasos.filter((paso) => !paso.hecho);
  if (pendientes.length === 0) return null;

  const siguiente = pendientes[0];

  return (
    <section className="pasos-senales panel">
      <div className="panel-cabecera">
        <div>
          <h2 className="panel-titulo">Para desbloquear senales</h2>
          <p className="vacio panel-nota">
            Siguiente: <strong>{siguiente.titulo}</strong>.{" "}
            {pendientes.length} paso{pendientes.length === 1 ? "" : "s"} pendiente
            {pendientes.length === 1 ? "" : "s"}.
          </p>
        </div>
      </div>

      <ol className="pasos-lista">
        {pasos.map((paso, indice) => (
          <li
            key={paso.id}
            className={`paso-item ${paso.hecho ? "hecho" : ""} ${
              paso.id === siguiente.id ? "siguiente" : ""
            }`}
          >
            <span className="paso-numero num" aria-hidden="true">
              {paso.hecho ? "✓" : indice + 1}
            </span>
            <div className="paso-cuerpo">
              <strong>{paso.titulo}</strong>
              <p className="vacio">{paso.detalle}</p>
              {!paso.hecho && (
                <div className="paso-acciones">
                  {paso.cta && (
                    <Link href={paso.cta.href} className="enlace">
                      {paso.cta.etiqueta} →
                    </Link>
                  )}
                  {paso.comando && (
                    <code className="paso-comando">{paso.comando}</code>
                  )}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
