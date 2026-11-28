import { useState } from 'react'
import { api } from '../api/client'
import type { Customer, PaymentType, Product, Sale, User } from '../api/types'
import { useAuth } from '../auth/auth-context'
import { Icon } from '../components/Icon'
import { useToast } from '../components/toast-context'
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  Loading,
  Modal,
  PageHeader,
} from '../components/ui'
import { date, dateTime, peso, todayManila } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function SalesPage() {
  const { user, isOwner } = useAuth()
  const [day, setDay] = useState(todayManila())
  const [payment, setPayment] = useState<PaymentType | ''>('')
  const [openSaleId, setOpenSaleId] = useState<number | null>(null)

  const sales = useApi(
    () => api.get<Sale[]>('/sales', { date: day || undefined, paymentType: payment || undefined }),
    [day, payment],
  )
  // Lookup data for names (users list is Owner-only on the backend).
  const lookups = useApi(
    () =>
      Promise.all([
        api.get<Customer[]>('/customers'),
        api.get<Product[]>('/products'),
        isOwner ? api.get<User[]>('/users') : Promise.resolve([] as User[]),
      ]),
    [isOwner],
  )
  const customerName = new Map((lookups.data?.[0] ?? []).map((c) => [c.customerId, c.customerName]))
  const productName = new Map((lookups.data?.[1] ?? []).map((p) => [p.productId, p.productName]))
  const userName = new Map((lookups.data?.[2] ?? []).map((u) => [u.userId, u.fullName]))
  if (user) userName.set(user.userId, `${user.fullName} (you)`)

  const list = sales.data ?? []
  const total = list.reduce((sum, s) => sum + s.totalAmount, 0)

  return (
    <>
      <PageHeader title="Sales" subtitle="Every sale recorded at the store." />

      <div className="toolbar">
        <div className="filters">
          <label className="field">
            <span>Date</span>
            <input
              className="input"
              type="date"
              value={day}
              max={todayManila()}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          {day && (
            <button className="btn btn-ghost" onClick={() => setDay('')}>
              Show all dates
            </button>
          )}
        </div>
        <div className="chips">
          {(['', 'Cash', 'Utang'] as const).map((type) => (
            <button
              key={type || 'all'}
              className={`chip${payment === type ? ' active' : ''}`}
              onClick={() => setPayment(type)}
            >
              {type || 'All payments'}
            </button>
          ))}
        </div>
      </div>

      <section className="card card-flush">
        {sales.loading && !sales.data ? (
          <Loading />
        ) : sales.error ? (
          <div className="alert alert-danger m-16">
            <strong>{sales.error.message}</strong>
            <span>{sales.error.errors.join(' ')}</span>
          </div>
        ) : list.length === 0 ? (
          <EmptyState icon="receipt" title="No sales found">
            {day ? `No sales on ${date(day)}.` : 'No sales recorded yet.'}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Sale</th>
                  <th>Date and time</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th className="right">Total</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.saleId} className="clickable" onClick={() => setOpenSaleId(s.saleId)}>
                    <td>
                      <strong>#{s.saleId}</strong>
                    </td>
                    <td>{dateTime(s.saleDate)}</td>
                    <td>
                      {s.customerId ? (
                        customerName.get(s.customerId) ?? `Customer #${s.customerId}`
                      ) : (
                        <span className="subtle">Walk-in</span>
                      )}
                    </td>
                    <td>
                      <Badge tone={s.paymentType === 'Cash' ? 'success' : 'warning'}>
                        {s.paymentType}
                      </Badge>
                    </td>
                    <td className="right num">
                      <strong>{peso(s.totalAmount)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>
                    {list.length} sale{list.length === 1 ? '' : 's'}
                  </td>
                  <td className="right num">{peso(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {openSaleId !== null && (
        <SaleDetails
          saleId={openSaleId}
          customerName={customerName}
          productName={productName}
          userName={userName}
          canVoid={isOwner}
          onClose={() => setOpenSaleId(null)}
          onVoided={() => {
            setOpenSaleId(null)
            sales.reload()
          }}
        />
      )}
    </>
  )
}

/** One sale with its items. GET /sales/:id, void with DELETE /sales/:id */
function SaleDetails({
  saleId,
  customerName,
  productName,
  userName,
  canVoid,
  onClose,
  onVoided,
}: {
  saleId: number
  customerName: Map<number, string>
  productName: Map<number, string>
  userName: Map<number, string>
  canVoid: boolean
  onClose: () => void
  onVoided: () => void
}) {
  const toast = useToast()
  const { data: sale, loading, error } = useApi(() => api.get<Sale>(`/sales/${saleId}`), [saleId])
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function voidSale() {
    setBusy(true)
    try {
      await api.delete(`/sales/${saleId}`)
      toast.success(`Sale #${saleId} voided`, 'The items were returned to stock.')
      onVoided()
    } catch (err) {
      toast.error(err)
      setConfirming(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Modal
        title={`Sale #${saleId}`}
        onClose={onClose}
        size="lg"
        footer={
          canVoid && sale ? (
            <>
              <button className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
              <button className="btn btn-danger" onClick={() => setConfirming(true)}>
                <Icon name="trash" size={16} /> Void sale
              </button>
            </>
          ) : undefined
        }
      >
        {loading && !sale ? (
          <Loading />
        ) : error || !sale ? (
          <div className="alert alert-danger">{error?.message}</div>
        ) : (
          <>
            <dl className="details">
              <div>
                <dt>Date and time</dt>
                <dd>{dateTime(sale.saleDate)}</dd>
              </div>
              <div>
                <dt>Recorded by</dt>
                <dd>{userName.get(sale.userId) ?? `User #${sale.userId}`}</dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd>
                  {sale.customerId
                    ? (customerName.get(sale.customerId) ?? `Customer #${sale.customerId}`)
                    : 'Walk-in'}
                </dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>
                  <Badge tone={sale.paymentType === 'Cash' ? 'success' : 'warning'}>
                    {sale.paymentType}
                  </Badge>
                  {sale.utang && (
                    <span className="subtle">
                      {' '}
                      {sale.utang.status} · due {date(sale.utang.dueDate)}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <div className="card card-flush table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="right">Qty</th>
                    <th className="right">Unit price</th>
                    <th className="right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(sale.items ?? []).map((item) => (
                    <tr key={item.saleItemId}>
                      <td>{productName.get(item.productId) ?? `Product #${item.productId}`}</td>
                      <td className="right num">{item.quantity}</td>
                      <td className="right num">{peso(item.unitPrice)}</td>
                      <td className="right num">{peso(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Total</td>
                    <td className="right num">{peso(sale.totalAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Modal>

      {confirming && (
        <ConfirmDialog
          title={`Void sale #${saleId}?`}
          message="The sale will be deleted and its items will go back to stock. Sales with partly paid utang cannot be voided."
          confirmLabel="Void sale"
          busy={busy}
          onConfirm={voidSale}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  )
}
