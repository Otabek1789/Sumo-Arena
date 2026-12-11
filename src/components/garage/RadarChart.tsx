/** Olti o'qli radar-diagramma (sof SVG). Qiymatlar 0..100. */
export function RadarChart({ axes, title }: { axes: { label: string; value: number }[]; title: string }) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const R = 74;
  const n = axes.length;
  const point = (i: number, k: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k];
  };
  const poly = (k: number) => axes.map((_, i) => point(i, k).join(',')).join(' ');
  const shape = axes.map((a, i) => point(i, Math.max(0.04, a.value / 100)).join(',')).join(' ');

  return (
    <figure className="m-0">
      <svg viewBox={`-34 0 ${size + 68} ${size}`} className="mx-auto w-full max-w-[300px]" role="img" aria-label={title}>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <polygon key={k} points={poly(k)} fill="none" stroke="#2c2c37" strokeWidth="1" />
        ))}
        {axes.map((_, i) => {
          const [x, y] = point(i, 1);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#2c2c37" strokeWidth="1" />;
        })}
        <polygon points={shape} fill="rgb(255 45 70 / 0.28)" stroke="#ff2d46" strokeWidth="2" strokeLinejoin="round" />
        {axes.map((a, i) => {
          const [x, y] = point(i, 1.27);
          return (
            <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontWeight="600" fill="#a3a3ae">
              {a.label}
            </text>
          );
        })}
      </svg>
      {/* Ekran o'quvchilar uchun: qiymatlar jadval ko'rinishida */}
      <figcaption className="sr-only">
        {title}: {axes.map((a) => `${a.label} ${a.value}`).join(', ')}
      </figcaption>
    </figure>
  );
}
