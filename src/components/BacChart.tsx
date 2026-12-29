import type { CurvePoint } from '../lib/bac'
import { formatPromille } from '../lib/format'

interface BacChartProps {
  points: CurvePoint[]
  nowMs: number
  target: number
}

function toPath(
  points: CurvePoint[],
  x: (t: number) => number,
  y: (bac: number) => number,
): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.t).toFixed(1)} ${y(point.bac).toFixed(1)}`)
    .join(' ')
}

export function BacChart({ points, nowMs, target }: BacChartProps) {
  const width = 320
  const height = 140
  const pad = 12
  if (points.length < 2) {
    return <div className="chart empty">Curve appears after the session starts.</div>
  }

  const minT = points[0].t
  const maxT = points[points.length - 1].t
  const maxBac = Math.max(target + 0.3, ...points.map((p) => p.bac), 0.4)

  const x = (t: number) => pad + ((t - minT) / Math.max(1, maxT - minT)) * (width - pad * 2)
  const y = (bac: number) => height - pad - (bac / maxBac) * (height - pad * 2)

  const past = points.filter((point) => point.t <= nowMs)
  const future = points.filter((point) => point.t >= nowMs)
  const nowX = x(Math.min(maxT, Math.max(minT, nowMs)))
  const targetY = y(target)

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Estimated promille curve">
        <line x1={pad} x2={width - pad} y1={targetY} y2={targetY} className="chart-target" />
        {past.length > 1 && <path d={toPath(past, x, y)} className="chart-line" />}
        {future.length > 1 && <path d={toPath(future, x, y)} className="chart-line future" />}
        <line x1={nowX} x2={nowX} y1={pad} y2={height - pad} className="chart-now" />
      </svg>
      <figcaption>
        Target {formatPromille(target)}. Solid line is so far. Dashed line is the no-more-drinks projection.
      </figcaption>
    </figure>
  )
}
