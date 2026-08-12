-- Esquema de la base de datos de Product Scout.
-- Se ejecuta automaticamente la primera vez que se abre data/product-scout.db

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  activo INTEGER DEFAULT 1,
  favorito INTEGER DEFAULT 0,
  fecha_agregado TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS senales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  fuente TEXT NOT NULL,
  tipo_dato TEXT NOT NULL,
  valor REAL,
  valor_texto TEXT,
  fecha TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rubrica (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  criterio TEXT NOT NULL,
  peso INTEGER NOT NULL,
  descripcion TEXT,
  fecha_creacion TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analisis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  resumen TEXT,
  fortalezas_json TEXT,
  debilidades_json TEXT,
  tiendas_json TEXT,
  mercado TEXT,
  fecha TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS puntajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  puntaje REAL NOT NULL,
  desglose_json TEXT,
  fecha_calculo TEXT DEFAULT (datetime('now'))
);
