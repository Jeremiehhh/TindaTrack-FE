import { useEffect, useRef, useState } from 'react'
import { peso } from '../lib/format'

export interface DayPoint {
  /** YYYY-MM-DD */
  date: string
  totalSales: number
  transactionCount: number
}

const HEIGHT = 260
const PAD = { top: 24, right: 12, bottom: 30, left: 64 }
const MAX_BAR = 24
const RADIUS = 4

/** Rounds the axis maximum up to a clean number (e.g. 437 -> 500). */
function niceMax(value: number) {
  if (value <= 0) return 100
  const magnitude = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * magnitude >= value) return step * magnitude
  }
  return 10 * magnitude
}

/** Column path with a rounded data-end (top) and a square baseline. */
function columnPath(x: number, y: number, w: number, baseline: number) {
  const r = Math.min(RADIUS, w / 2, baseline - y)
  return `M${x},${baseline}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${baseline}Z`
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * Single-series column chart of sales per day (one hue, no legend - the
 * card title names the series). Hover any day for its exact numbers.
 */
export function SalesChart({ days }: { days: DayPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const max = Math.max(0, ...days.map((d) => d.totalSales))
  const yMax = niceMax(max)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * yMax)
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const baseline = PAD.top + plotH
  const slot = days.length ? plotW / days.length : 0
  const barW = Math.max(2, Math.min(MAX_BAR, slot - 2))
  const labelEvery = days.length > 16 ? 5 : 1
  const peakIndex = max > 0 ? days.findIndex((d) => d.totalSales === max) : -1
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH
  const hovered = hover !== null ? days[hover] : null

  return (
    <div ref={ref} className="chart" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label="Sales per day">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? 'chart-baseline' : 'chart-grid'}
              />
              <text x={PAD.left - 10} y={y(t)} className="chart-tick" textAnchor="end" dy="0.32em">
                {t >= 10000 ? `₱${t / 1000}K` : `₱${t.toLocaleString('en-PH')}`}
              </text>
            </g>
          ))}

          {days.map((d, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2
            const day = Number(d.date.slice(8))
            return (
              <g key={d.date}>
                {d.totalSales > 0 && (
                  <path
                    d={columnPath(x, y(d.totalSales), barW, baseline)}
                    className={`chart-bar${hover !== null && hover !== i ? ' dim' : ''}`}
                  />
                )}
                {(day === 1 || day % labelEvery === 0) && (
                  <text
                    x={PAD.left + i * slot + slot / 2}
                    y={HEIGHT - 10}
                    className="chart-tick"
                    textAnchor="middle"
                  >
                    {day}
                  </text>
                )}
                {i === peakIndex && hover === null && (
                  <text
                    x={PAD.left + i * slot + slot / 2}
                    y={y(d.totalSales) - 8}
                    className="chart-label"
                    textAnchor="middle"
                  >
                    {peso(d.totalSales)}
                  </text>
                )}
                {/* Hit target: the whole column slot, taller than the bar. */}
                <rect
                  x={PAD.left + i * slot}
                  y={PAD.top}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            )
          })}
        </svg>
      )}

      {hovered && hover !== null && (
        <div
          className="chart-tooltip"
          style={{
            left: Math.min(
              Math.max(PAD.left + hover * slot + slot / 2, 90),
              width - 90,
            ),
            top: Math.max(y(hovered.totalSales) - 12, 8),
          }}
        >
          <strong>
            {new Date(`${hovered.date}T00:00:00`).toLocaleDateString('en-PH', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </strong>
          <span className="num">{peso(hovered.totalSales)}</span>
          <span className="subtle">
            {hovered.transactionCount} sale{hovered.transactionCount === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </div>
  )
}
