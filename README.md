# Product Scout

Herramienta personal para investigar productos de dropshipping. Analiza cada
producto en tres ejes (demanda, competencia y una rubrica de "producto ganador")
y calcula un puntaje final para poder comparar candidatos con datos y no con
intuicion.

Estado actual: **completo de punta a punta**. Recolecta rubrica, demanda y
competencia, calcula un puntaje de 0 a 100 y lo muestra en un dashboard.

## Requisitos

- Node.js 20 o superior (verificar con `node --version`)
- npm (viene con Node)

## Como correr el proyecto

```bash
cd product-scout
npm install       # instala las dependencias (solo la primera vez)
npm run dev       # levanta la app en http://localhost:3000
```

`npm run dev` deja la terminal ocupada mostrando los pedidos que recibe la app;
eso es normal. Se corta con `Ctrl + C`. Los cambios en el codigo se recargan
solos en el navegador, no hace falta reiniciar nada.

La base de datos SQLite se crea sola en `data/product-scout.db` la primera vez
que la app o un script la usan. Si borras ese archivo, se vuelve a crear vacio.

## Claves de API

1. Copiar `.env.example` a `.env.local`.
2. Completar cada clave cuando llegue la fase que la necesita.

| Variable | Para que sirve | Donde se saca |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Armar la rubrica y puntuar productos | console.anthropic.com |
| `YOUTUBE_API_KEY` | Buscar los videos de la rubrica | console.cloud.google.com |
| `META_ACCESS_TOKEN` | Consultar anuncios en la Meta Ad Library | developers.facebook.com |

`.env.local` esta ignorado por git, asi que las claves nunca se suben.

## Scripts de recoleccion

Se corren desde la terminal, parados en la carpeta del proyecto:

```bash
npm run rubrica   # construye la rubrica de producto ganador (YouTube + Claude)
npm run trends    # recolecta senales de demanda (Google Trends)
npm run ads       # recolecta senales de competencia (Meta Ad Library)
npm run score     # calcula el puntaje final de cada producto
```

El orden habitual de trabajo es: `rubrica` una sola vez, despues `trends` y
`ads` cada vez que agregues productos al CSV, y `score` al final para
recalcular el ranking.

### npm run rubrica

Busca videos sobre productos ganadores en espanol e ingles, baja sus
subtitulos, se los pasa a Claude y guarda los criterios que se repiten en la
tabla `rubrica`. Muestra la rubrica en pantalla y pide confirmacion antes de
guardar.

```bash
npm run rubrica                # 15 videos, pregunta antes de guardar
npm run rubrica -- --max=8     # menos videos (mas rapido y barato)
npm run rubrica -- --si        # guarda sin preguntar
```

Se corre una sola vez. Al guardar, reemplaza la rubrica anterior completa.

### npm run trends

Lee los productos de un CSV, consulta el interes de busqueda de los ultimos
12 meses y guarda las senales con `fuente = "google_trends"`.

```bash
npm run trends                     # usa data/productos.csv, pais AR
npm run trends -- --geo=MX         # otro pais
npm run trends -- --pausa=20       # mas segundos entre consultas
npm run trends -- --faltantes      # solo los que quedaron sin datos
npm run trends -- --csv=otra.csv   # otra lista
```

El CSV lleva una columna `nombre` y otra opcional `categoria`:

```csv
nombre,categoria
botella termica,hogar
masajeador de cuello,bienestar
```

Senales que guarda por producto: `direccion` (subiendo / estable / bajando),
`cambio_pct`, `promedio_12m`, `geo`, `volumen_bajo` y `serie_12m` con los 53
puntos semanales. Cada corrida exitosa reemplaza los datos anteriores de ese
producto.

### npm run ads

Busca en la Meta Ad Library cuantos anuncios activos hay para cada producto y
hace cuanto corre el mas antiguo. Guarda las senales con `fuente = "meta_ads"`.

```bash
npm run ads                        # mercados europeos por defecto
npm run ads -- --paises=ES,DE      # elegir mercados (maximo 10)
npm run ads -- --faltantes         # solo los que quedaron sin datos
npm run ads -- --pausa=5           # mas espera entre consultas
```

Senales que guarda: `cantidad_anuncios`, `anunciantes_unicos`,
`dias_corriendo_max`, `dias_corriendo_promedio`, `fecha_mas_antigua`, `paises`
y `ejemplos` con los tres anuncios mas viejos.

**Por que consulta paises europeos.** La Ad Library solo archiva anuncios
comerciales entregados en la Union Europea y el Reino Unido, porque alli la ley
obliga a publicarlos. En el resto del mundo la API devuelve unicamente anuncios
politicos. Consultar por Argentina no traeria ningun anuncio de producto. Por
eso se usa Europa como termometro: si alguien lleva meses anunciando un
producto en Espana o Alemania, es una senal fuerte de que le funciona, aunque
vos vendas en otro mercado.

### npm run score

Combina las senales con los pesos de la rubrica y guarda un puntaje de 0 a 100
por producto en la tabla `puntajes`, junto con el desglose de como se llego a
ese numero.

```bash
npm run score
```

**Que mide y que no.** La rubrica tiene 12 criterios, pero solo tres se pueden
evaluar con datos publicos:

| Criterio de la rubrica | Se calcula con |
| --- | --- |
| Tendencia de crecimiento sostenida | direccion y cambio de Google Trends |
| Volumen de ventas y demanda validada | interes medio de los 12 meses |
| Competencia existente como validacion | anuncios activos y su antiguedad |

Los otros nueve (margen, calidad, proveedores, tiempo de envio, etc.) necesitan
datos que ninguna API entrega y hay que evaluarlos a mano. Por eso cada puntaje
viene con su **cobertura**: el porcentaje del peso total de la rubrica que se
pudo evaluar automaticamente. Con solo Google Trends la cobertura es 20%; al
sumar Meta Ads sube a 29%.

El puntaje es un **filtro para descartar rapido**, no un veredicto. Sirve para
elegir cuales cinco productos investigar a fondo entre cincuenta candidatos.

## La app

```bash
npm run dev
```

Despues abrir http://localhost:3000. Hay un menu lateral fijo con cuatro
secciones (en el celular pasa a ser una barra inferior):

| Seccion | Ruta | Que hay |
| --- | --- | --- |
| Dashboard | `/dashboard` | El ranking de productos |
| Analizar | `/analizar` | Analisis bajo demanda de un producto |
| Rubrica | `/rubrica` | Los criterios y sus pesos, de solo lectura |
| Configuracion | `/configuracion` | Que claves de API estan cargadas |

La raiz (`/`) redirige al dashboard.

Para frenar el servidor: `Ctrl + C` en la terminal.

### Dashboard

- Tarjetas con el total de productos, cuantos tienen puntaje y la cobertura.
- Tabla ordenable por cualquier columna (clic en el encabezado).
- Filtros por categoria y por rango de puntaje.
- Clic en un producto para ver el desglose criterio por criterio, el grafico de
  interes de los ultimos 12 meses y todas las senales crudas.

### Analisis bajo demanda

En la seccion Analizar, el buscador queda siempre arriba: escribis el nombre de
un producto, elegis el mercado y debajo aparece un indicador de carga mientras
busca en la web quien lo esta vendiendo hoy. Despues muestra la evaluacion
contra los criterios de tu rubrica con fortalezas, debilidades y links a tiendas
reales. La busqueda queda en la URL (`/analizar?q=...&mercado=...`), asi que el
resultado se puede compartir o volver a el.

Devuelve como maximo 5 tiendas, variadas entre los paises del mercado elegido.
Cada analisis guarda en que mercado se hizo, asi que se pueden comparar dos
lecturas del mismo producto en regiones distintas.

Tarda entre 30 y 60 segundos porque hace varias busquedas de verdad. Si el
producto no estaba en la lista, queda agregado a la tabla `productos` y podes
correrle `trends`, `ads` y `score` despues.

Ojo: recargar la pantalla de resultados dispara un analisis nuevo (y su costo).

#### Mercados disponibles

Estados Unidos y Europa (por defecto), Estados Unidos, Europa, Espana, Reino
Unido, Latinoamerica y Global. Cuando el mercado elegido no incluye
Latinoamerica, las tiendas de esa region se descartan aunque el modelo las
sugiera.

Los mercados se definen en `lib/mercados.ts`: para agregar uno nuevo alcanza con
sumarlo a esa lista.

#### Agregar otro filtro

El buscador dibuja sus filtros solos a partir de `lib/filtros.ts`. Para sumar
uno nuevo (rango de precio, categoria, lo que sea):

1. Agregalo al array `FILTROS_BUSQUEDA` con sus opciones y su valor por defecto.
2. Leelo en `app/api/analizar/route.ts`, que es donde se decide que hace.

El input, el select y el pasaje por la URL ya quedan resueltos.

Cada analisis queda guardado en la tabla `analisis` con su fecha, asi que se
puede comparar como cambio la lectura de un producto con el tiempo. Cuesta
alrededor de 10 a 15 centavos de dolar por consulta.

## Limites de las APIs

**YouTube Data API** (oficial y gratuita): 10.000 unidades por dia. Cada
busqueda cuesta 100 unidades y `npm run rubrica` hace 2 busquedas, o sea 200
unidades por corrida: alcanza para unas 50 corridas diarias. Bajar los
subtitulos no consume cuota. Si se agota, el script lo avisa y hay que esperar
al dia siguiente.

**Google Trends** (no oficial): no publica limites, pero corta las respuestas
cuando se lo consulta seguido. En la practica:

- Con 12 segundos de pausa fallan aproximadamente 1 de cada 5 consultas.
- Ante un corte el script reintenta solo, esperando 20s, 45s y 90s.
- Si un producto igual queda sin datos, se recupera con `--faltantes` sin
  volver a consultar los que ya funcionaron.
- Para listas largas conviene `--pausa=20` o mas y correrlo tranquilo.

No hay forma de evitar esto del todo: es el precio de no tener una API oficial
de Trends. Nada se rompe, solo hay que reintentar.

**Meta Ad Library** (oficial y gratuita): no publica un limite fijo. Cuando se
la consulta demasiado seguido responde con el error 613 y hay que esperar; el
script reintenta solo (30s y 90s). El token de acceso dura unos **60 dias**:
cuando vence, las consultas fallan con error 190 y hay que generar uno nuevo.

**Anthropic** (de pago): `npm run rubrica` manda unas 45.000 palabras de
transcripciones en una sola consulta. Con `claude-sonnet-5` eso cuesta menos de
20 centavos de dolar por corrida. Como la rubrica se arma una vez, el gasto
total es despreciable.

## Interpretar los resultados

`volumen_bajo = si` significa que el interes promedio del producto es menor a 5
sobre 100. En ese rango la serie es casi toda ceros y la direccion es ruido, no
tendencia: no conviene tomar decisiones con ese dato.

## Estructura

```
app/                      Interfaz web y rutas de API
  layout.tsx              Estructura con el menu lateral
  navegacion.tsx          Sidebar y barra inferior (cliente)
  page.tsx                Redirige a /dashboard
  dashboard/              Ranking de productos
  analizar/               Analisis bajo demanda (buscador + resultado)
  rubrica/                Criterios y pesos, de solo lectura
  configuracion/          Estado de las claves de API
  productos/[id]/         Detalle con el desglose del puntaje
  formulario-busqueda.tsx Input + filtros que llevan al analisis (cliente)
  tabla-productos.tsx     Tabla ordenable y filtros (componente de cliente)
  api/analizar/           POST: analiza un producto con busqueda web
  api/productos/          GET (listar) y POST (crear)
  api/productos/[id]/     GET (producto + senales + ultimo puntaje)
  api/scoring/            GET (ranking) y POST (calcular puntaje)
scripts/                  Scripts que se corren a mano desde la terminal
lib/                      Logica de negocio reutilizable
  db.ts                   Conexion a SQLite, tipos y consultas
  schema.sql              Definicion de las tablas
  scoring.ts              Calculo del puntaje
  mercados.ts             Mercados sobre los que se puede analizar
  filtros.ts              Filtros del buscador (se dibujan solos)
  csv.ts                  Lectura de la lista de productos
  clients/                Clientes de APIs externas
data/product-scout.db     Base de datos local
```

**Principio de diseno:** la logica de negocio vive en `lib/`. Tanto los scripts
de `scripts/` como las rutas de `app/api/` llaman a esas mismas funciones; nunca
duplican la logica.

## Base de datos

| Tabla | Que guarda |
| --- | --- |
| `productos` | Los productos candidatos a analizar |
| `senales` | Cada dato recolectado de una fuente externa |
| `rubrica` | Los criterios de producto ganador y su peso |
| `puntajes` | El puntaje calculado de cada producto y su desglose |
| `analisis` | Los analisis cualitativos con busqueda web y su mercado |

Para mirar la base a mano: `sqlite3 data/product-scout.db` y despues `.tables`.

Las columnas que se agregan despues de haber creado la base se suman solas al
abrirla (ver `agregarColumnasFaltantes` en `lib/db.ts`), asi que no hace falta
borrar `data/product-scout.db` ni perder los datos ya recolectados.
