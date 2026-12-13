import React from 'react';

export interface Series {
  label: string;
  values: Array<number | null>;
  color: string;
  dashed?: boolean;
}

/** Default drawing width; pass `width` near the container's real width (e.g. 400 on phone pages) so text keeps its size. */
const DEFAULT_W = 900;
const PAD_L = 56;
const PAD_B = 28;
const PAD_T = 12;

/** Line chart drawn the way the design canvas draws it: three hairlines, labels in grey. */
export function LineChart({
  series,
  xLabels,
  yMax,
  yMin = 0,
  unit = '',
  height = 220,
  ariaLabel,
  marker,
  width: W = DEFAULT_W,
}: {
  series: Series[];
  width?: number;
  xLabels: string[];
  yMax: number;
  yMin?: number;
  unit?: string;
  height?: number;
  ariaLabel: string;
  marker?: { series: number; index: number };
}): React.ReactElement {
  const plotH = height - PAD_B - PAD_T;
  const n = Math.max(...series.map((s) => s.values.length));
  const x = (i: number): number => PAD_L + (i * (W - PAD_L - 8)) / Math.max(1, n - 1);
  const y = (v: number): number => PAD_T + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const ticks = [yMax, (yMax + yMin) / 2, yMin];
  const labelEvery = Math.max(1, Math.ceil(xLabels.length / 6));

  const segments = (values: Array<number | null>): string[] => {
    const out: string[] = [];
    let cur: string[] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (cur.length) out.push(cur.join(' '));
        cur = [];
      } else {
        cur.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      }
    });
    if (cur.length) out.push(cur.join(' '));
    return out;
  };

  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" aria-label={ariaLabel} className="overflow-visible">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W} y1={y(t)} y2={y(t)} stroke="#E8E8EC" />
          <text x={0} y={y(t) + 4} fontSize={11} fill="#686D76">
            {Math.round(t).toLocaleString()}
            {unit}
          </text>
        </g>
      ))}
      {series.map((s) =>
        segments(s.values).map((pts, k) => (
          <polyline
            key={`${s.label}-${k}`}
            fill="none"
            stroke={s.color}
            strokeWidth={s.dashed ? 2.5 : 3}
            strokeDasharray={s.dashed ? '6 5' : undefined}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={pts}
          />
        )),
      )}
      {marker && series[marker.series]?.values[marker.index] != null ? (
        <circle
          cx={x(marker.index)}
          cy={y(series[marker.series].values[marker.index] as number)}
          r={6}
          fill="#FFFFFF"
          stroke={series[marker.series].color}
          strokeWidth={3}
        />
      ) : null}
      {xLabels.map((l, i) =>
        i % labelEvery === 0 || i === xLabels.length - 1 ? (
          <text key={`${l}-${i}`} x={x(i)} y={height - 6} fontSize={11} fill="#686D76" textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}>
            {l}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/** Rounded columns, one series. */
export function ColumnChart({
  values,
  labels,
  yMax,
  unit = '',
  height = 200,
  color = '#0066FF',
  ariaLabel,
  width: W = DEFAULT_W,
}: {
  values: number[];
  width?: number;
  labels: string[];
  yMax: number;
  unit?: string;
  height?: number;
  color?: string | ((v: number, i: number) => string);
  ariaLabel: string;
}): React.ReactElement {
  const plotH = height - PAD_B - PAD_T;
  const slot = (W - PAD_L) / values.length;
  const bw = Math.min(40, slot * 0.6);
  const y = (v: number): number => PAD_T + plotH - (v / yMax) * plotH;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" aria-label={ariaLabel}>
      {[yMax, yMax / 2, 0].map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W} y1={y(t)} y2={y(t)} stroke="#E8E8EC" />
          <text x={0} y={y(t) + 4} fontSize={11} fill="#686D76">
            {Math.round(t).toLocaleString()}
            {unit}
          </text>
        </g>
      ))}
      {values.map((v, i) => {
        const cx = PAD_L + slot * i + slot / 2;
        const fill = typeof color === 'function' ? color(v, i) : color;
        return (
          <g key={labels[i]}>
            <rect x={cx - bw / 2} y={y(v)} width={bw} height={Math.max(0, y(0) - y(v))} rx={6} fill={fill} />
            <text x={cx} y={height - 6} fontSize={11} fill="#686D76" textAnchor="middle">
              {labels[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
