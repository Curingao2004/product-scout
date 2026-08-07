import { NextResponse } from "next/server";
import { getDb, type Producto, type Puntaje, type Senal } from "@/lib/db";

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
