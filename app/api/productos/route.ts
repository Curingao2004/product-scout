import { NextResponse } from "next/server";
import { getDb, type Producto } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const productos = db
    .prepare("SELECT * FROM productos ORDER BY id DESC")
    .all() as Producto[];

  return NextResponse.json(productos);
}

export async function POST(request: Request) {
  const cuerpo = (await request.json()) as {
    nombre?: string;
    categoria?: string;
  };

  if (!cuerpo.nombre) {
    return NextResponse.json({ error: "Falta el nombre" }, { status: 400 });
  }

  const db = getDb();
  const { lastInsertRowid } = db
    .prepare("INSERT INTO productos (nombre, categoria) VALUES (?, ?)")
    .run(cuerpo.nombre, cuerpo.categoria ?? null);

  const producto = db
    .prepare("SELECT * FROM productos WHERE id = ?")
    .get(lastInsertRowid) as Producto;

  return NextResponse.json(producto, { status: 201 });
}
