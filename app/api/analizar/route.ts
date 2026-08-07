import { NextResponse } from "next/server";
import {
  getDb,
  guardarAnalisis,
  guardarProductoSiNoExiste,
  type CriterioRubrica,
} from "@/lib/db";
import { analizarProducto } from "@/lib/clients/analizador";
import { leerFiltros } from "@/lib/filtros";
import { buscarMercado } from "@/lib/mercados";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** La busqueda web puede tardar bastante mas que un pedido normal. */
export const maxDuration = 120;

export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => ({}))) as Record<
    string,
    string | undefined
  >;

  const nombre = cuerpo.nombre?.trim();
  if (!nombre) {
    return NextResponse.json(
      { error: "Falta el nombre del producto" },
      { status: 400 },
    );
  }

  const filtros = leerFiltros(cuerpo);
  const mercado = buscarMercado(filtros.mercado);

  const producto = guardarProductoSiNoExiste(nombre, null);

  const db = getDb();
  const rubrica = db.prepare("SELECT * FROM rubrica").all() as CriterioRubrica[];

  const resultado = await analizarProducto(producto.nombre, rubrica, mercado);
  if (!resultado.ok) {
    return NextResponse.json({ error: resultado.error }, { status: 502 });
  }

  const analisis = guardarAnalisis(producto.id, resultado.datos, mercado.id);

  return NextResponse.json(
    {
      producto,
      analisis: resultado.datos,
      mercado: { id: mercado.id, etiqueta: mercado.etiqueta },
      fecha: analisis.fecha,
      criterios_usados: rubrica.length,
    },
    { status: 201 },
  );
}
