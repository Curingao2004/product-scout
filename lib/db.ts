import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = path.join(process.cwd(), "data", "product-scout.db");
const SCHEMA_PATH = path.join(process.cwd(), "lib", "schema.sql");

export type Producto = {
  id: number;
  nombre: string;
  categoria: string | null;
  activo: number;
  favorito: number;
  fecha_agregado: string;
};

export type Senal = {
  id: number;
  producto_id: number;
  fuente: string;
  tipo_dato: string;
  valor: number | null;
  valor_texto: string | null;
  fecha: string;
};

export type CriterioRubrica = {
  id: number;
  criterio: string;
  peso: number;
  descripcion: string | null;
  fecha_creacion: string;
};

export type Puntaje = {
  id: number;
  producto_id: number;
  puntaje: number;
  desglose_json: string | null;
  fecha_calculo: string;
};

export type Analisis = {
  id: number;
  producto_id: number;
  resumen: string | null;
  fortalezas_json: string | null;
  debilidades_json: string | null;
  tiendas_json: string | null;
  mercado: string | null;
  fecha: string;
};

let db: Database.Database | null = null;

/**
 * Devuelve la conexion a SQLite, creando el archivo y las tablas
 * la primera vez que se llama.
 */
export function getDb(): Database.Database {
  if (db) return db;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  agregarColumnasFaltantes(db);

  return db;
}

/**
 * CREATE TABLE IF NOT EXISTS no toca las tablas que ya existen, asi que las
 * columnas agregadas despues hay que sumarlas a mano en las bases viejas.
 */
function agregarColumnasFaltantes(db: Database.Database) {
  const columnasNuevas: [tabla: string, columna: string, tipo: string][] = [
    ["analisis", "mercado", "TEXT"],
    ["productos", "favorito", "INTEGER DEFAULT 0"],
  ];

  for (const [tabla, columna, tipo] of columnasNuevas) {
    const existentes = db.prepare(`PRAGMA table_info(${tabla})`).all() as {
      name: string;
    }[];

    if (!existentes.some((fila) => fila.name === columna)) {
      db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${tipo}`);
    }
  }
}

/**
 * Busca un producto por nombre (sin distinguir mayusculas) y lo crea si
 * todavia no existe. Asi los scripts pueden correr varias veces sobre la
 * misma lista sin duplicar filas.
 */
export function guardarProductoSiNoExiste(
  nombre: string,
  categoria: string | null,
): Producto {
  const db = getDb();
  const existente = db
    .prepare("SELECT * FROM productos WHERE lower(nombre) = lower(?)")
    .get(nombre) as Producto | undefined;

  if (existente) return existente;

  const { lastInsertRowid } = db
    .prepare("INSERT INTO productos (nombre, categoria) VALUES (?, ?)")
    .run(nombre, categoria);

  return db
    .prepare("SELECT * FROM productos WHERE id = ?")
    .get(lastInsertRowid) as Producto;
}

/** Reemplaza todas las senales de una fuente para un producto. */
export function reemplazarSenales(
  productoId: number,
  fuente: string,
  senales: { tipo_dato: string; valor?: number | null; valor_texto?: string | null }[],
) {
  const db = getDb();
  const insertar = db.prepare(
    `INSERT INTO senales (producto_id, fuente, tipo_dato, valor, valor_texto)
     VALUES (?, ?, ?, ?, ?)`,
  );

  db.transaction(() => {
    db.prepare("DELETE FROM senales WHERE producto_id = ? AND fuente = ?").run(
      productoId,
      fuente,
    );

    for (const senal of senales) {
      insertar.run(
        productoId,
        fuente,
        senal.tipo_dato,
        senal.valor ?? null,
        senal.valor_texto ?? null,
      );
    }
  })();
}

export type FilaDashboard = {
  id: number;
  nombre: string;
  categoria: string | null;
  activo: number;
  favorito: number;
  puntaje: number | null;
  desglose_json: string | null;
  fecha_calculo: string | null;
  direccion: string | null;
  cambio_pct: number | null;
  volumen_bajo: string | null;
  cantidad_anuncios: number | null;
  dias_corriendo_max: number | null;
};

/**
 * Una fila por producto con su ultimo puntaje y senales principales.
 * Incluye activos y descartados (activo=0) para la bandeja de decisiones.
 */
export function obtenerFilasDashboard(): FilaDashboard[] {
  const db = getDb();

  return db
    .prepare(
      `SELECT
         p.id,
         p.nombre,
         p.categoria,
         p.activo,
         COALESCE(p.favorito, 0) AS favorito,
         pt.puntaje,
         pt.desglose_json,
         pt.fecha_calculo,
         MAX(CASE WHEN s.fuente = 'google_trends' AND s.tipo_dato = 'direccion' THEN s.valor_texto END) AS direccion,
         MAX(CASE WHEN s.fuente = 'google_trends' AND s.tipo_dato = 'cambio_pct' THEN s.valor END) AS cambio_pct,
         MAX(CASE WHEN s.fuente = 'google_trends' AND s.tipo_dato = 'volumen_bajo' THEN s.valor_texto END) AS volumen_bajo,
         MAX(CASE WHEN s.fuente = 'meta_ads' AND s.tipo_dato = 'cantidad_anuncios' THEN s.valor END) AS cantidad_anuncios,
         MAX(CASE WHEN s.fuente = 'meta_ads' AND s.tipo_dato = 'dias_corriendo_max' THEN s.valor END) AS dias_corriendo_max
       FROM productos p
       LEFT JOIN senales s ON s.producto_id = p.id
       LEFT JOIN puntajes pt
         ON pt.id = (
           SELECT id FROM puntajes
           WHERE producto_id = p.id
           ORDER BY fecha_calculo DESC, id DESC
           LIMIT 1
         )
       GROUP BY p.id
       ORDER BY p.favorito DESC, p.activo DESC, pt.puntaje DESC NULLS LAST, p.nombre`,
    )
    .all() as FilaDashboard[];
}

/** Marca un producto como activo (1) o descartado (0). */
export function marcarProductoActivo(id: number, activo: boolean): boolean {
  const resultado = getDb()
    .prepare("UPDATE productos SET activo = ? WHERE id = ?")
    .run(activo ? 1 : 0, id);

  return resultado.changes > 0;
}

/** Marca un producto como favorito (1) o lo saca (0). */
export function marcarProductoFavorito(
  id: number,
  favorito: boolean,
): boolean {
  const resultado = getDb()
    .prepare("UPDATE productos SET favorito = ? WHERE id = ?")
    .run(favorito ? 1 : 0, id);

  return resultado.changes > 0;
}

/**
 * Agrega un puntaje al historial del producto. No borra los anteriores: la
 * serie completa es lo que alimenta el grafico de evolucion del dashboard.
 * Las consultas que necesitan "el puntaje actual" toman el mas reciente.
 */
export function guardarPuntaje(
  productoId: number,
  puntaje: number,
  desgloseJson: string,
) {
  getDb()
    .prepare(
      "INSERT INTO puntajes (producto_id, puntaje, desglose_json) VALUES (?, ?, ?)",
    )
    .run(productoId, puntaje, desgloseJson);
}

export type PuntoHistorial = {
  fecha: string;
  promedio: number;
  productos: number;
};

/**
 * Promedio de puntaje por dia. Si un producto se recalculo varias veces en
 * el mismo dia se toma su ultimo valor, para que un recalculo no pese doble.
 */
export function obtenerHistorialPuntajes(dias: number | null): PuntoHistorial[] {
  const db = getDb();

  return db
    .prepare(
      `WITH ultimo_por_dia AS (
         SELECT
           date(fecha_calculo) AS fecha,
           producto_id,
           puntaje,
           ROW_NUMBER() OVER (
             PARTITION BY date(fecha_calculo), producto_id
             ORDER BY fecha_calculo DESC, id DESC
           ) AS orden
         FROM puntajes
       )
       SELECT
         fecha,
         ROUND(AVG(puntaje), 1) AS promedio,
         COUNT(*) AS productos
       FROM ultimo_por_dia
       WHERE orden = 1
         AND (:dias IS NULL OR fecha >= date('now', '-' || :dias || ' days'))
       GROUP BY fecha
       ORDER BY fecha`,
    )
    .all({ dias }) as PuntoHistorial[];
}

/**
 * Guarda un analisis cualitativo. A diferencia de las senales, aca se
 * acumula historial: sirve comparar como cambio la lectura de un producto.
 */
export function guardarAnalisis(
  productoId: number,
  analisis: {
    resumen: string;
    fortalezas: string[];
    debilidades: string[];
    tiendas: { nombre: string; url: string }[];
  },
  mercado: string,
): Analisis {
  const db = getDb();
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO analisis
         (producto_id, resumen, fortalezas_json, debilidades_json, tiendas_json, mercado)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      productoId,
      analisis.resumen,
      JSON.stringify(analisis.fortalezas),
      JSON.stringify(analisis.debilidades),
      JSON.stringify(analisis.tiendas),
      mercado,
    );

  return db
    .prepare("SELECT * FROM analisis WHERE id = ?")
    .get(lastInsertRowid) as Analisis;
}

/** Ultimo analisis guardado de un producto, si existe. */
export function obtenerUltimoAnalisis(productoId: number): Analisis | null {
  const db = getDb();
  const fila = db
    .prepare(
      "SELECT * FROM analisis WHERE producto_id = ? ORDER BY fecha DESC, id DESC LIMIT 1",
    )
    .get(productoId) as Analisis | undefined;

  return fila ?? null;
}

export type AnalisisHistorial = Analisis & {
  nombre: string;
};

/** Ultimos analisis con el nombre del producto, para reabrirlos sin gastar API. */
export function obtenerHistorialAnalisis(limite = 20): AnalisisHistorial[] {
  return getDb()
    .prepare(
      `SELECT a.*, p.nombre
       FROM analisis a
       JOIN productos p ON p.id = a.producto_id
       ORDER BY a.fecha DESC, a.id DESC
       LIMIT ?`,
    )
    .all(limite) as AnalisisHistorial[];
}

export function obtenerAnalisisPorId(id: number): AnalisisHistorial | null {
  const fila = getDb()
    .prepare(
      `SELECT a.*, p.nombre
       FROM analisis a
       JOIN productos p ON p.id = a.producto_id
       WHERE a.id = ?`,
    )
    .get(id) as AnalisisHistorial | undefined;

  return fila ?? null;
}

/** Ultimo analisis de un producto en un mercado concreto (por nombre). */
export function buscarAnalisisGuardado(
  nombre: string,
  mercadoId: string,
): AnalisisHistorial | null {
  const fila = getDb()
    .prepare(
      `SELECT a.*, p.nombre
       FROM analisis a
       JOIN productos p ON p.id = a.producto_id
       WHERE lower(p.nombre) = lower(?)
         AND a.mercado = ?
       ORDER BY a.fecha DESC, a.id DESC
       LIMIT 1`,
    )
    .get(nombre, mercadoId) as AnalisisHistorial | undefined;

  return fila ?? null;
}

/** True si el producto ya tiene senales guardadas de esa fuente. */
export function tieneSenales(productoId: number, fuente: string): boolean {
  const db = getDb();
  const fila = db
    .prepare(
      "SELECT 1 FROM senales WHERE producto_id = ? AND fuente = ? LIMIT 1",
    )
    .get(productoId, fuente);

  return Boolean(fila);
}
