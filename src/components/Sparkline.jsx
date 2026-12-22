// `fluid` stretches to the container width (used in the drawer so it never overflows on phones).
export default function Sparkline({ data, width = 80, height = 24, color, fluid = false }) {
  if (!data?.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / span) * (height - 2) - 1}`).join(' ');
  const stroke = color ?? (data[data.length - 1] >= data[0] ? '#22c55e' : '#ef4444');
  return (
    <svg
      width={fluid ? '100%' : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fluid ? 'none' : undefined}
      className="block"
      aria-hidden
    >
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
