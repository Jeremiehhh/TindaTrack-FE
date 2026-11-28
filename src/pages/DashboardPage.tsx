import { Link } from 'react-router'
import { api } from '../api/client'
import type { Customer, Product, Sale, Utang } from '../api/types'
import { useAuth } from '../auth/auth-context'
import { Icon } from '../components/Icon'
import { Badge, EmptyState, Loading, PageHeader, StatCard } from '../components/ui'
import { date, daysUntil, peso, time, todayManila } from '../lib/format'
import { useApi } from '../lib/useApi'

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  )
  if (hour < 12) return 'Magandang umaga'
  if (hour < 18) return 'Magandang hapon'
  return 'Magandang gabi'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const today = todayManila()

  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([
        api.get<Sale[]>('/sales', { date: today }),
        api.get<Product[]>('/products', { lowStock: true }),
        api.get<Utang[]>('/utang', { status: 'Unpaid' }),
        api.get<Customer[]>('/customers'),
      ]),
    [today],
  )

  const firstName = user?.fullName.split(' ')[0] ?? ''

  if (loading && !data) return <Loading />
  if (error) {
    return (
      <div className="alert alert-danger">
        <strong>{error.message}</strong>
        <span>{error.errors.join(' ')}</span>
      </div>
    )
  }
  if (!data) return null

  const [sales, lowStock, unpaid, customers] = data
  const customerName = new Map(customers.map((c) => [c.customerId, c.customerName]))
  const salesTotal = sales.reduce((sum, s) => sum + s.totalAmount, 0)
  const cashTotal = sales
    .filter((s) => s.paymentType === 'Cash')
    .reduce((sum, s) => sum + s.totalAmount, 0)
  const unpaidBalance = unpaid.reduce((sum, u) => sum + u.amountDue - u.amountPaid, 0)
  const outOfStock = lowStock.filter((p) => p.stockQty === 0).length

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}!`}
        subtitle={`Here's how the store is doing today, ${date(today)}.`}
        actions={
          <>
            <button className="btn btn-secondary" onClick={reload}>
              <Icon name="refresh" size={16} /> Refresh
            </button>
            <Link to="/pos" className="btn btn-primary">
              <Icon name="cart" size={16} /> New sale
            </Link>
          </>
        }
      />

      <div className="stats">
        <StatCard
          label="Sales today"
          value={peso(salesTotal)}
          hint={`${peso(cashTotal)} cash`}
          icon="cart"
        />
        <StatCard
          label="Transactions today"
          value={sales.length}
          hint={sales.length === 1 ? 'sale recorded' : 'sales recorded'}
          icon="receipt"
          tone="info"
        />
        <StatCard
          label="Unpaid utang"
          value={peso(unpaidBalance)}
          hint={`${unpaid.length} open record${unpaid.length === 1 ? '' : 's'}`}
          icon="wallet"
          tone="accent"
        />
        <StatCard
          label="Low stock items"
          value={lowStock.length}
          hint={outOfStock ? `${outOfStock} out of stock` : 'need restocking'}
          icon="alert"
          tone="danger"
        />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Low stock</h2>
            <Link to="/products" className="link-sm">
              View products
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <EmptyState icon="check" title="All stocked up">
              No product is at or below its reorder level.
            </EmptyState>
          ) : (
            <ul className="list">
              {lowStock.map((p) => (
                <li key={p.productId}>
                  <div>
                    <strong>{p.productName}</strong>
                    <span className="subtle">Reorder at {p.reorderLevel}</span>
                  </div>
                  <Badge tone={p.stockQty === 0 ? 'danger' : 'warning'}>
                    {p.stockQty === 0 ? 'Out of stock' : `${p.stockQty} left`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Utang to collect</h2>
            <Link to="/utang" className="link-sm">
              View utang
            </Link>
          </div>
          {unpaid.length === 0 ? (
            <EmptyState icon="wallet" title="No unpaid utang">
              Every customer is fully paid.
            </EmptyState>
          ) : (
            <ul className="list">
              {unpaid.slice(0, 6).map((u) => {
                const days = daysUntil(u.dueDate)
                return (
                  <li key={u.utangId}>
                    <div>
                      <strong>{customerName.get(u.customerId) ?? `Customer #${u.customerId}`}</strong>
                      <span className="subtle">Due {date(u.dueDate)}</span>
                    </div>
                    <div className="list-end">
                      <strong className="num">{peso(u.amountDue - u.amountPaid)}</strong>
                      <Badge tone={days < 0 ? 'danger' : days <= 3 ? 'warning' : 'neutral'}>
                        {days < 0
                          ? `${-days}d overdue`
                          : days === 0
                            ? 'Due today'
                            : `in ${days}d`}
                      </Badge>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Today's sales</h2>
          <span className="subtle">{sales.length} total</span>
        </div>
        {sales.length === 0 ? (
          <EmptyState icon="receipt" title="No sales yet today">
            Sales you record will show up here.
          </EmptyState>
        ) : (
          <ul className="list">
            {sales.slice(0, 8).map((s) => (
              <li key={s.saleId}>
                <div>
                  <strong>Sale #{s.saleId}</strong>
                  <span className="subtle">
                    {time(s.saleDate)}
                    {s.customerId ? ` · ${customerName.get(s.customerId) ?? ''}` : ' · Walk-in'}
                  </span>
                </div>
                <div className="list-end">
                  <Badge tone={s.paymentType === 'Cash' ? 'success' : 'warning'}>
                    {s.paymentType}
                  </Badge>
                  <strong className="num">{peso(s.totalAmount)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
