import { NextResponse } from "next/server";
import {
  getDb,
  marcarProductoActivo,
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

/** Actualiza flags del producto. Hoy: activo (1) / descartado (0). */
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
  };

  if (cuerpo.activo === undefined) {
    return NextResponse.json(
      { error: "Indica activo: true o false" },
      { status: 400 },
    );
  }

  const activo =
    cuerpo.activo === true || cuerpo.activo === 1
      ? true
      : cuerpo.activo === false || cuerpo.activo === 0
        ? false
        : null;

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

  return NextResponse.json({ id: productoId, activo: activo ? 1 : 0 });
}
