import { NextResponse } from "next/server";
import {
  getDb,
  marcarProductoActivo,
  marcarProductoFavorito,
  type Producto,
  type Puntaje,
  type Senal,
} from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/productos/[id]">,
) {
  const { id } = await context.params;
  const db = getDb();

  const producto = db.prepare("SELECT * FROM productos WHERE id = ?").get(id) as
    | Producto
    | undefined;

  if (!producto) {
    return NextResponse.json(
      { error: "Producto no encontrado" },
      { status: 404 },
    );
  }

  const senales = db
    .prepare("SELECT * FROM senales WHERE producto_id = ? ORDER BY fecha DESC")
    .all(id) as Senal[];

  const puntaje = db
    .prepare(
      "SELECT * FROM puntajes WHERE producto_id = ? ORDER BY fecha_calculo DESC LIMIT 1",
    )
    .get(id) as Puntaje | undefined;

  return NextResponse.json({ producto, senales, puntaje: puntaje ?? null });
}

/** Actualiza flags del producto: activo y/o favorito. */
export async function PATCH(
  request: Request,
  context: RouteContext<"/api/productos/[id]">,
) {
  const { id } = await context.params;
  const productoId = Number(id);

  if (!Number.isInteger(productoId) || productoId <= 0) {
    return NextResponse.json({ error: "ID invalido" }, { status: 400 });
  }

  const cuerpo = (await request.json().catch(() => ({}))) as {
    activo?: boolean | number;
    favorito?: boolean | number;
  };

  if (cuerpo.activo === undefined && cuerpo.favorito === undefined) {
    return NextResponse.json(
      { error: "Indica activo y/o favorito" },
      { status: 400 },
    );
  }

  const respuesta: { id: number; activo?: number; favorito?: number } = {
    id: productoId,
  };

  if (cuerpo.activo !== undefined) {
    const activo = leerFlag(cuerpo.activo);
    if (activo === null) {
      return NextResponse.json(
        { error: "activo debe ser true/false o 1/0" },
        { status: 400 },
      );
    }
    if (!marcarProductoActivo(productoId, activo)) {
      return NextResponse.json(
        { error: "Producto no encontrado" },
        { status: 404 },
      );
    }
    respuesta.activo = activo ? 1 : 0;
  }

  if (cuerpo.favorito !== undefined) {
    const favorito = leerFlag(cuerpo.favorito);
    if (favorito === null) {
      return NextResponse.json(
        { error: "favorito debe ser true/false o 1/0" },
        { status: 400 },
      );
    }
    if (!marcarProductoFavorito(productoId, favorito)) {
      return NextResponse.json(
        { error: "Producto no encontrado" },
        { status: 404 },
      );
    }
    respuesta.favorito = favorito ? 1 : 0;
  }

  return NextResponse.json(respuesta);
}

function leerFlag(valor: boolean | number): boolean | null {
  if (valor === true || valor === 1) return true;
  if (valor === false || valor === 0) return false;
  return null;
}
