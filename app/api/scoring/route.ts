import { NextResponse } from "next/server";
import {
  getDb,
  obtenerFilasDashboard,
  guardarPuntaje,
  type CriterioRubrica,
  type Producto,
  type Senal,
} from "@/lib/db";
import { calcularPuntaje } from "@/lib/scoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(obtenerFilasDashboard());
}

export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => ({}))) as {
    producto_id?: number;
  };

  const db = getDb();
  const rubrica = db.prepare("SELECT * FROM rubrica").all() as CriterioRubrica[];

  if (rubrica.length === 0) {
    return NextResponse.json(
      { error: "La rubrica esta vacia. Corre npm run rubrica." },
      { status: 422 },
    );
  }

  const productos = cuerpo.producto_id
    ? (db
        .prepare("SELECT * FROM productos WHERE id = ?")
        .all(cuerpo.producto_id) as Producto[])
    : (db
        .prepare("SELECT * FROM productos WHERE activo = 1")
        .all() as Producto[]);

  if (productos.length === 0) {
    return NextResponse.json(
      { error: "Producto no encontrado" },
      { status: 404 },
    );
  }

  const calculados = [];
  const omitidos = [];

  for (const producto of productos) {
    const senales = db
      .prepare("SELECT * FROM senales WHERE producto_id = ?")
      .all(producto.id) as Senal[];

    try {
      const resultado = calcularPuntaje(producto, senales, rubrica);
      guardarPuntaje(
        producto.id,
        resultado.puntaje,
        JSON.stringify({
          cobertura: resultado.cobertura,
          items: resultado.desglose,
        }),
      );
      calculados.push(resultado);
    } catch (error) {
      omitidos.push({
        producto_id: producto.id,
        motivo: error instanceof Error ? error.message : String(error),
      });
    }
  }

  if (calculados.length === 0) {
    return NextResponse.json(
      { error: "Ningun producto tiene senales suficientes", omitidos },
      { status: 422 },
    );
  }

  return NextResponse.json({ calculados, omitidos }, { status: 201 });
}
