import type { CSSProperties } from "react";

export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

export function TablaSkeleton({ filas = 5 }: { filas?: number }) {
  return (
    <div className="tabla-caja tabla-skeleton" aria-busy="true" aria-label="Cargando productos">
      <table>
        <thead>
          <tr>
            <th className="col-check">
              <Skeleton className="skeleton-check" />
            </th>
            <th>
              <Skeleton style={{ width: "40%" }} />
            </th>
            <th>
              <Skeleton style={{ width: "55%" }} />
            </th>
            <th className="num">
              <Skeleton style={{ width: "48px", marginLeft: "auto" }} />
            </th>
            <th className="num">
              <Skeleton style={{ width: "72px", marginLeft: "auto" }} />
            </th>
            <th className="num">
              <Skeleton style={{ width: "64px", marginLeft: "auto" }} />
            </th>
            <th className="col-accion">
              <Skeleton style={{ width: "56px", marginLeft: "auto" }} />
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: filas }, (_, i) => (
            <tr key={i}>
              <td className="col-check">
                <Skeleton className="skeleton-check" />
              </td>
              <td>
                <Skeleton style={{ width: `${55 + (i % 3) * 12}%` }} />
              </td>
              <td>
                <Skeleton style={{ width: "42%" }} />
              </td>
              <td className="num">
                <Skeleton className="skeleton-dial" />
              </td>
              <td className="num">
                <Skeleton style={{ width: "70px", marginLeft: "auto" }} />
              </td>
              <td className="num">
                <Skeleton style={{ width: "52px", marginLeft: "auto" }} />
              </td>
              <td className="col-accion">
                <Skeleton style={{ width: "64px", marginLeft: "auto" }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
