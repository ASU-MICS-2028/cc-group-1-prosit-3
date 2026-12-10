import { fmtTime } from '../lib/format';
import type { AirDaysMonth, AirForecastPoint } from '../types/redesign';

const axis = { font: '400 10px var(--font-sans)', fill: 'var(--color-text-secondary)' } as const;
const path = (pts: [number, number][]): string =>
  pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}` : '';

/** 48 h AQI band chart on the EPA category bands, "now" marked (A8). */
export function AirChart({
  points,
  nowLabel = 'Now',
  summary,
}: {
  points: AirForecastPoint[];
  nowLabel?: string;
  summary: string;
}) {
  const W = 358;
  const H = 220;
  const L = 30;
  const R = 4;
  const T = 8;
  const B = 26;
  const top = Math.max(160, Math.ceil(Math.max(...points.map((p) => p.aqiHigh)) / 50) * 50 + 10);
  const n = points.length;
  const X = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1);
  const Y = (v: number) => T + (H - T - B) * (1 - Math.min(v, top) / top);
  const nowIdx = points.findIndex((p) => !p.measured) - 1;
  const ni = nowIdx < 0 ? 0 : nowIdx;
  const bands = [
    [0, 50, 'var(--aqi-good)', 'Good'],
    [50, 100, 'var(--aqi-moderate)', 'Moderate'],
    [100, 150, 'var(--aqi-usg)', 'Sensitive groups'],
    [150, 200, 'var(--aqi-unhealthy)', 'Unhealthy'],
  ] as const;
  const fc = points
    .map((p, i) => [i, p] as const)
    .filter(([, p]) => !p.measured || p === points[ni]);
  const upper = fc.map(([i, p]) => [X(i), Y(p.aqiHigh)] as [number, number]);
  const lower = fc.map(([i, p]) => [X(i), Y(p.aqiLow)] as [number, number]).reverse();
  const ticks = points
    .map((p, i) => ({ i, d: new Date(p.hourUtc) }))
    .filter(
      ({ i, d }) =>
        i === ni || (d.getHours() === 0 && i > ni + 3) || (d.getHours() === 12 && i > ni + 3),
    );
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={summary}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {bands
        .filter(([lo]) => lo < top)
        .map(([lo, hi, c, name]) => (
          <g key={name}>
            <rect
              x={L}
              y={Y(Math.min(hi, top))}
              width={W - L - R}
              height={Y(lo) - Y(Math.min(hi, top))}
              style={{ fill: c, opacity: 0.16 }}
            />
            {hi <= top && (
              <text x={L + 4} y={Y(hi) + 12} style={axis}>
                {name}
              </text>
            )}
          </g>
        ))}
      {[50, 100, 150]
        .filter((v) => v < top)
        .map((v) => (
          <text key={v} x={L - 4} y={Y(v) + 3} textAnchor="end" style={axis}>
            {v}
          </text>
        ))}
      <path
        d={`${path([...upper, ...lower])} Z`}
        style={{ fill: 'var(--color-text-primary)', opacity: 0.1 }}
      />
      <path
        d={path(points.slice(0, ni + 1).map((p, i) => [X(i), Y(p.aqi)]))}
        style={{ fill: 'none', stroke: 'var(--color-text-primary)', strokeWidth: 2 }}
      />
      <path
        d={path(fc.map(([i, p]) => [X(i), Y(p.aqi)]))}
        style={{
          fill: 'none',
          stroke: 'var(--color-text-primary)',
          strokeWidth: 2,
          strokeDasharray: '4 3',
        }}
      />
      <line
        x1={X(ni)}
        x2={X(ni)}
        y1={T}
        y2={H - B}
        style={{ stroke: 'var(--color-text-primary)', strokeWidth: 1 }}
      />
      <circle
        cx={X(ni)}
        cy={Y(points[ni]?.aqi ?? 0)}
        r={4}
        style={{
          fill: 'var(--color-text-primary)',
          stroke: 'var(--color-bg-card)',
          strokeWidth: 2,
        }}
      />
      <text
        x={X(ni) + 6}
        y={T + 10}
        style={{ ...axis, font: '500 11px var(--font-sans)', fill: 'var(--color-text-primary)' }}
      >
        {nowLabel}
      </text>
      {ticks.map(({ i, d }) => (
        <text key={i} x={X(i)} y={H - 8} textAnchor="middle" style={axis}>
          {i === ni ? fmtTime(d) : d.getHours() === 0 ? 'Midnight' : fmtTime(d)}
        </text>
      ))}
    </svg>
  );
}

/** Speed by hour, today (solid, then dashed forecast) against last week (C4 main chart). */
export function SpeedChart({
  rows,
  nowLabel,
  summary,
}: {
  rows: { hour: number; today: number | null; forecast: number | null; lastWeek: number }[];
  nowLabel: string;
  summary: string;
}) {
  const W = 900;
  const H = 260;
  const L = 40;
  const B = 28;
  const X = (i: number) => L + ((W - L - 10) * i) / (rows.length - 1);
  const Y = (v: number) => 10 + (H - 10 - B) * (1 - v / 60);
  const today = rows.map((r, i) => [i, r.today] as const).filter(([, v]) => v != null) as [
    number,
    number,
  ][];
  const fc = rows.map((r, i) => [i, r.forecast] as const).filter(([, v]) => v != null) as [
    number,
    number,
  ][];
  const ni = today.length ? today[today.length - 1][0] : 0;
  const lab = { font: '400 11px var(--font-sans)', fill: 'var(--color-text-secondary)' } as const;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={summary}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {[0, 20, 40, 60].map((v) => (
        <g key={v}>
          <line
            x1={L}
            x2={W - 10}
            y1={Y(v)}
            y2={Y(v)}
            style={{ stroke: 'var(--color-border-hairline)' }}
          />
          <text x={L - 8} y={Y(v) + 4} textAnchor="end" style={lab}>
            {v}
          </text>
        </g>
      ))}
      <path
        d={path(rows.map((r, i) => [X(i), Y(r.lastWeek)]))}
        style={{ fill: 'none', stroke: 'var(--color-text-muted)', strokeWidth: 2 }}
      />
      <path
        d={path(today.map(([i, v]) => [X(i), Y(v)]))}
        style={{ fill: 'none', stroke: 'var(--series-5)', strokeWidth: 2.5 }}
      />
      <path
        d={path(fc.map(([i, v]) => [X(i), Y(v)]))}
        style={{
          fill: 'none',
          stroke: 'var(--series-5)',
          strokeWidth: 2.5,
          strokeDasharray: '5 4',
        }}
      />
      <line
        x1={X(ni)}
        x2={X(ni)}
        y1={10}
        y2={H - B}
        style={{ stroke: 'var(--color-text-primary)', strokeWidth: 1 }}
      />
      <text
        x={X(ni) + 6}
        y={22}
        style={{ ...lab, font: '500 11px var(--font-sans)', fill: 'var(--color-text-primary)' }}
      >
        {nowLabel}
      </text>
      {rows.map((r, i) =>
        r.hour % 3 === 2 || i === 0 ? (
          <text key={r.hour} x={X(i)} y={H - 8} textAnchor="middle" style={lab}>
            {String(r.hour).padStart(2, '0')}:00
          </text>
        ) : null,
      )}
      <text
        x={X(rows.length - 3)}
        y={Y(rows[rows.length - 3].lastWeek) - 8}
        textAnchor="middle"
        style={{ ...lab, font: '500 11px var(--font-sans)' }}
      >
        Last week
      </text>
    </svg>
  );
}

/** Metered against estimated feeder load, last 24 h (alert drawer). */
export function LoadChart({
  metered,
  estimated,
  summary,
}: {
  metered: number[];
  estimated: number[];
  summary: string;
}) {
  const W = 392;
  const H = 140;
  const max = Math.ceil(Math.max(...estimated, ...metered) / 5) * 5 + 2;
  const min = Math.max(0, Math.floor(Math.min(...metered) / 5) * 5 - 2);
  const X = (i: number) => 30 + ((W - 34) * i) / 24;
  const Y = (v: number) => 8 + (H - 30) * (1 - (v - min) / (max - min));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={summary}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {[min + 2, Math.round((min + max) / 2), max - 2].map((v) => (
        <g key={v}>
          <line
            x1={30}
            x2={W - 4}
            y1={Y(v)}
            y2={Y(v)}
            style={{ stroke: 'var(--color-border-hairline)' }}
          />
          <text x={26} y={Y(v) + 3} textAnchor="end" style={axis}>
            {v}
          </text>
        </g>
      ))}
      <path
        d={path(metered.map((v, i) => [X(i), Y(v)]))}
        style={{ fill: 'none', stroke: 'var(--series-5)', strokeWidth: 2 }}
      />
      <path
        d={path(estimated.map((v, i) => [X(i), Y(v)]))}
        style={{ fill: 'none', stroke: 'var(--series-4)', strokeWidth: 2 }}
      />
      <text x={X(0)} y={H - 6} style={axis}>
        24 h ago
      </text>
      <text x={X(24)} y={H - 6} textAnchor="end" style={axis}>
        Now
      </text>
      <text
        x={X(24) - 2}
        y={Y(estimated[24]) - 6}
        textAnchor="end"
        style={{ font: '500 11px var(--font-sans)', fill: 'var(--series-4)' }}
      >
        Estimated {estimated[24].toFixed(1)} kW
      </text>
      <text
        x={X(24) - 2}
        y={Y(metered[24]) + 14}
        textAnchor="end"
        style={{ font: '500 11px var(--font-sans)', fill: 'var(--series-5)' }}
      >
        Metered {metered[24].toFixed(1)} kW
      </text>
    </svg>
  );
}

const DAY_COLS = [
  'var(--aqi-good)',
  'var(--aqi-moderate)',
  'var(--aqi-usg)',
  'var(--aqi-unhealthy)',
];
export const DAY_NAMES = ['Good', 'Moderate', 'Unhealthy for sensitive groups', 'Unhealthy'];

/** Air quality days by category per month (D2 main chart). */
export function AirDaysChart({ months }: { months: AirDaysMonth[] }) {
  const W = 760;
  const L = 90;
  const rowh = 34;
  const H = months.length * (rowh + 14) + 6;
  const scale = (W - L - 10) / 31;
  const label = months
    .map(
      (m) =>
        `${m.month}: ${m.good} good, ${m.moderate} moderate, ${m.usg} unhealthy for sensitive groups, ${m.unhealthy} unhealthy`,
    )
    .join('; ');
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Air quality days by category. ${label}`}
        style={{ width: '100%', maxWidth: 760, height: 'auto', display: 'block' }}
      >
        {months.map((m, r) => {
          const y = r * (rowh + 14);
          let x = L;
          const vals = [m.good, m.moderate, m.usg, m.unhealthy];
          return (
            <g key={m.month}>
              <text
                x={0}
                y={y + rowh / 2 + 4}
                style={{ font: '400 13px var(--font-sans)', fill: 'var(--color-text-secondary)' }}
              >
                {m.month}
              </text>
              {vals.map((v, k) => {
                if (v === 0) return null;
                const w = v * scale;
                const x0 = x;
                x += w;
                return (
                  <g key={k}>
                    <rect
                      x={x0}
                      y={y}
                      width={Math.max(0, w - 2)}
                      height={rowh}
                      rx={3}
                      style={{ fill: DAY_COLS[k] }}
                    />
                    {w > 22 && (
                      <text
                        x={x0 + w / 2 - 1}
                        y={y + rowh / 2 + 4}
                        textAnchor="middle"
                        style={{
                          font: '500 12px var(--font-sans)',
                          fill: k === 3 ? '#FFFFFF' : '#1F1B16',
                        }}
                      >
                        {v}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
        {DAY_NAMES.map((n, k) => (
          <span key={n} className="row d-caption t2" style={{ gap: 6 }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: DAY_COLS[k] }} />
            {n}
          </span>
        ))}
      </div>
    </>
  );
}
