"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type ItemNav = {
  href: string;
  etiqueta: string;
  icono: ReactNode;
};

const ITEMS_PRINCIPALES: ItemNav[] = [
  {
    href: "/dashboard",
    etiqueta: "Dashboard",
    icono: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
  },
  {
    href: "/analizar",
    etiqueta: "Analizar",
    icono: (
      <>
        <circle cx="11" cy="11" r="6" />
        <line x1="15.5" y1="15.5" x2="21" y2="21" />
      </>
    ),
  },
  {
    href: "/rubrica",
    etiqueta: "Rubrica",
    icono: (
      <>
        <polyline points="3 6 4.8 7.8 8 4.5" />
        <polyline points="3 13 4.8 14.8 8 11.5" />
        <polyline points="3 20 4.8 21.8 8 18.5" />
        <line x1="11" y1="6" x2="21" y2="6" />
        <line x1="11" y1="13" x2="21" y2="13" />
        <line x1="11" y1="20" x2="21" y2="20" />
      </>
    ),
  },
];

/**
 * Separada del resto a proposito: en el SaaS a futuro el usuario final no
 * va a tener acceso a Configuracion (es panel de claves de API), asi que
 * hoy ya queda visualmente aparte del resto de la navegacion.
 */
const ITEMS_SECUNDARIOS: ItemNav[] = [
  {
    href: "/configuracion",
    etiqueta: "Configuracion",
    icono: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
      </>
    ),
  },
];

export default function Navegacion() {
  const ruta = usePathname();

  return (
    <nav className="nav" aria-label="Secciones">
      <Link href="/dashboard" className="nav-marca">
        <span className="nav-marca-punto" aria-hidden="true" />
        <span className="nav-marca-texto">Product Scout</span>
      </Link>

      <ul className="nav-lista">
        {ITEMS_PRINCIPALES.map((item) => (
          <ItemDeNav key={item.href} item={item} ruta={ruta} />
        ))}
      </ul>

      <ul className="nav-lista nav-lista-secundaria">
        {ITEMS_SECUNDARIOS.map((item) => (
          <ItemDeNav key={item.href} item={item} ruta={ruta} />
        ))}
      </ul>
    </nav>
  );
}

function ItemDeNav({ item, ruta }: { item: ItemNav; ruta: string }) {
  const activo = ruta === item.href || ruta.startsWith(`${item.href}/`);

  return (
    <li>
      <Link
        href={item.href}
        className={`nav-item ${activo ? "activo" : ""}`}
        aria-current={activo ? "page" : undefined}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icono">
          {item.icono}
        </svg>
        <span className="nav-texto">{item.etiqueta}</span>
      </Link>
    </li>
  );
}
