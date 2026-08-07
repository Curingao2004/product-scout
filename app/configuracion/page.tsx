export const dynamic = "force-dynamic";

type Variable = {
  nombre: string;
  para: string;
  donde: string;
};

const VARIABLES: Variable[] = [
  {
    nombre: "ANTHROPIC_API_KEY",
    para: "Armar la rubrica desde YouTube y analizar productos con busqueda web.",
    donde: "console.anthropic.com",
  },
  {
    nombre: "YOUTUBE_API_KEY",
    para: "Buscar los videos con los que se construye la rubrica.",
    donde: "console.cloud.google.com",
  },
  {
    nombre: "META_ACCESS_TOKEN",
    para: "Consultar anuncios activos y su antiguedad en la Meta Ad Library.",
    donde: "developers.facebook.com",
  },
];

export default function ConfiguracionPage() {
  // Solo se mira si la variable tiene contenido: el valor nunca sale de aca.
  const estados = VARIABLES.map((variable) => ({
    ...variable,
    configurada: Boolean(process.env[variable.nombre]?.trim()),
  }));

  const faltantes = estados.filter((estado) => !estado.configurada);

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Configuracion</h1>
        <p>
          Estado de las claves de API. Se muestra unicamente si estan cargadas o
          no; el valor no se lee ni se muestra nunca.
        </p>
      </header>

      {faltantes.length > 0 && (
        <div className="aviso-caja">
          {faltantes.length === 1
            ? `Falta ${faltantes[0].nombre}.`
            : `Faltan ${faltantes.length} claves.`}{" "}
          Cargalas en el archivo <code>.env.local</code> y reinicia{" "}
          <code>npm run dev</code> para que las tome.
        </div>
      )}

      <ul className="claves">
        {estados.map((estado) => (
          <li key={estado.nombre} className="clave">
            <div className="clave-cabecera">
              <code className="clave-nombre">{estado.nombre}</code>
              <span
                className={`insignia ${estado.configurada ? "subiendo" : "bajando"}`}
              >
                {estado.configurada ? "Conectado" : "Falta configurar"}
              </span>
            </div>
            <p className="clave-para">{estado.para}</p>
            <p className="vacio clave-donde">Se obtiene en {estado.donde}</p>
          </li>
        ))}
      </ul>

      <p className="vacio nota-config">
        Las claves viven en <code>.env.local</code>, que no se sube a git. El
        token de Meta vence cada 60 dias aproximadamente: si las consultas de
        anuncios empiezan a fallar, hay que generar uno nuevo.
      </p>
    </main>
  );
}
