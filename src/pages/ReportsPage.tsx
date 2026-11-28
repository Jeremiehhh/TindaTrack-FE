import { useState } from 'react'
import { api } from '../api/client'
import type { DailyReport, MonthlyReport, TopProduct } from '../api/types'
import { SalesChart, type DayPoint } from '../components/SalesChart'
import { EmptyState, Loading, PageHeader, StatCard } from '../components/ui'
import { date, peso, todayManila } from '../lib/format'
import { useApi } from '../lib/useApi'

type Mode = 'daily' | 'monthly'

/** Fills every day of the month, so days without sales show as 0. */
function fillMonth(month: string, totals: MonthlyReport['dailyTotals']): DayPoint[] {
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const byDate = new Map(totals.map((t) => [t.date, t]))
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, '0')}`
    return byDate.get(day) ?? { date: day, totalSales: 0, transactionCount: 0 }
  })
}

function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
}

export default function ReportsPage() {
  const [mode, setMode] = useState<Mode>('daily')
  const [day, setDay] = useState(todayManila())
  const [month, setMonth] = useState(todayManila().slice(0, 7))
  const [showTable, setShowTable] = useState(false)

  const { data, loading, error } = useApi<DailyReport | MonthlyReport>(
    () =>
      mode === 'daily'
        ? api.get<DailyReport>('/reports/daily', { date: day })
        : api.get<MonthlyReport>('/reports/monthly', { month }),
    [mode, day, month],
  )

  const report = data && (mode === 'daily' ? 'date' in data : 'month' in data) ? data : null
  const period = mode === 'daily' ? date(day) : monthLabel(month)

  return (
    <>
      <PageHeader title="Reports" subtitle="Sales totals for a day or a whole month." />

      <div className="toolbar">
        <div className="chips">
          <button
            className={`chip${mode === 'daily' ? ' active' : ''}`}
            onClick={() => setMode('daily')}
          >
            Daily
          </button>
          <button
            className={`chip${mode === 'monthly' ? ' active' : ''}`}
            onClick={() => setMode('monthly')}
          >
            Monthly
          </button>
        </div>
        {mode === 'daily' ? (
          <input
            className="input input-auto"
            type="date"
            value={day}
            max={todayManila()}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            aria-label="Report date"
          />
        ) : (
          <input
            className="input input-auto"
            type="month"
            value={month}
            max={todayManila().slice(0, 7)}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            aria-label="Report month"
          />
        )}
      </div>

      {error ? (
        <div className="alert alert-danger">
          <strong>{error.message}</strong>
          <span>{error.errors.join(' ')}</span>
        </div>
      ) : loading && !report ? (
        <Loading />
      ) : report ? (
        <>
          <div className="stats">
            <StatCard label={`Total sales · ${period}`} value={peso(report.totalSales)} icon="chart" />
            <StatCard
              label="Transactions"
              value={report.transactionCount}
              hint={
                report.transactionCount
                  ? `avg ${peso(report.totalSales / report.transactionCount)} per sale`
                  : 'no sales'
              }
              icon="receipt"
              tone="info"
            />
            <StatCard label="Cash sales" value={peso(report.cashSales)} icon="wallet" tone="brand" />
            <StatCard
              label="Utang sales"
              value={peso(report.utangSales)}
              hint="to be collected"
              icon="users"
              tone="accent"
            />
          </div>

          {'month' in report && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Sales per day</h2>
                  <p className="subtle">{monthLabel(report.month)} · hover a day for details</p>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowTable((s) => !s)}>
                  {showTable ? 'Show chart' : 'Show table'}
                </button>
              </div>
              {showTable ? (
                <DailyTable days={fillMonth(report.month, report.dailyTotals)} />
              ) : (
                <SalesChart days={fillMonth(report.month, report.dailyTotals)} />
              )}
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <div>
                <h2>Top products</h2>
                <p className="subtle">Best sellers by pieces sold · {period}</p>
              </div>
            </div>
            <TopProducts products={report.topProducts} />
          </section>
        </>
      ) : null}
    </>
  )
}

/** Horizontal bars (one hue) with the value at the tip. */
function TopProducts({ products }: { products: TopProduct[] }) {
  if (products.length === 0) {
    return (
      <EmptyState icon="chart" title="No sales in this period">
        Best sellers will show up once sales are recorded.
      </EmptyState>
    )
  }
  const max = Math.max(...products.map((p) => p.quantitySold))
  return (
    <ol className="top-products">
      {products.map((p, i) => (
        <li key={p.productId}>
          <span className="rank">{i + 1}</span>
          <div className="top-main">
            <div className="top-row">
              <strong>{p.productName}</strong>
              <span className="muted num">{peso(p.revenue)}</span>
            </div>
            <div className="hbar-track">
              <span className="hbar" style={{ width: `${(p.quantitySold / max) * 100}%` }} />
              <span className="hbar-value num">
                {p.quantitySold} {p.quantitySold === 1 ? 'pc' : 'pcs'}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Table view of the same numbers as the chart (accessible alternative). */
function DailyTable({ days }: { days: DayPoint[] }) {
  const withSales = days.filter((d) => d.transactionCount > 0)
  if (withSales.length === 0) {
    return <EmptyState icon="chart" title="No sales this month" />
  }
  return (
    <div className="table-wrap card card-flush">
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th className="right">Transactions</th>
            <th className="right">Total sales</th>
          </tr>
        </thead>
        <tbody>
          {withSales.map((d) => (
            <tr key={d.date}>
              <td>{date(d.date)}</td>
              <td className="right num">{d.transactionCount}</td>
              <td className="right num">{peso(d.totalSales)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
