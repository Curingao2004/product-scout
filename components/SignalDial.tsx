/**
 * Dial circular de senal (0–100). El color indica fuerza:
 * >=70 up, >=40 strong (ambar), resto down.
 */
export default function SignalDial({
  value,
  size = 56,
}: {
  value: number;
  size?: number;
}) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset =
    circumference -
    (Math.min(Math.max(value, 0), 100) / 100) * circumference;
  const color =
    value >= 70
      ? "var(--signal-up)"
      : value >= 40
        ? "var(--signal-strong)"
        : "var(--signal-down)";

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Puntaje ${Math.round(value)} de 100`}
      className="signal-dial"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--border)"
        strokeWidth="4"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 0.6s ease-out" }}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: size * 0.28,
          fill: "var(--ink)",
          fontWeight: 500,
        }}
      >
        {Math.round(value)}
      </text>
    </svg>
  );
}
