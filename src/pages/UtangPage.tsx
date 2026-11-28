import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { Customer, Utang, UtangStatus } from '../api/types'
import { Icon } from '../components/Icon'
import { useToast } from '../components/toast-context'
import { Badge, EmptyState, Loading, Modal, PageHeader, StatCard } from '../components/ui'
import { date, daysUntil, peso } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function UtangPage() {
  const toast = useToast()
  const [status, setStatus] = useState<UtangStatus | ''>('Unpaid')
  const [paying, setPaying] = useState<Utang | null>(null)
  const [reminding, setReminding] = useState<number | null>(null)

  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([
        api.get<Utang[]>('/utang', { status: status || undefined }),
        api.get<Customer[]>('/customers'),
      ]),
    [status],
  )
  const records = data?.[0] ?? []
  const customers = new Map((data?.[1] ?? []).map((c) => [c.customerId, c]))

  const open = records.filter((u) => u.status === 'Unpaid')
  const balance = open.reduce((sum, u) => sum + u.amountDue - u.amountPaid, 0)
  const overdue = open.filter((u) => daysUntil(u.dueDate) < 0).length

  async function remind(u: Utang) {
    setReminding(u.utangId)
    try {
      const result = await api.post<{ phoneNumber: string; message: string }>(
        `/utang/${u.utangId}/reminders`,
      )
      toast.success(`SMS reminder sent to ${result.phoneNumber}`, result.message)
    } catch (err) {
      toast.error(err)
    } finally {
      setReminding(null)
    }
  }

  return (
    <>
      <PageHeader title="Utang" subtitle="Customer debts from sales paid later." />

      <div className="stats">
        <StatCard label="Balance to collect" value={peso(balance)} icon="wallet" tone="accent" />
        <StatCard label="Open records" value={open.length} icon="receipt" tone="info" />
        <StatCard
          label="Overdue"
          value={overdue}
          hint={overdue ? 'past their due date' : 'nothing overdue'}
          icon="alert"
          tone="danger"
        />
      </div>

      <div className="toolbar">
        <div className="chips">
          {(['Unpaid', 'Paid', ''] as const).map((s) => (
            <button
              key={s || 'all'}
              className={`chip${status === s ? ' active' : ''}`}
              onClick={() => setStatus(s)}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      <section className="card card-flush">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div className="alert alert-danger m-16">
            <strong>{error.message}</strong>
            <span>{error.errors.join(' ')}</span>
          </div>
        ) : records.length === 0 ? (
          <EmptyState icon="wallet" title="No utang records">
            {status === 'Unpaid' ? 'Nobody owes the store right now.' : 'Nothing to show.'}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Due date</th>
                  <th className="right">Amount due</th>
                  <th>Paid</th>
                  <th className="right">Balance</th>
                  <th>Status</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((u) => {
                  const customer = customers.get(u.customerId)
                  const days = daysUntil(u.dueDate)
                  const pct = Math.round((u.amountPaid / u.amountDue) * 100)
                  return (
                    <tr key={u.utangId}>
                      <td>
                        <strong>{customer?.customerName ?? `Customer #${u.customerId}`}</strong>
                        <div className="subtle">Sale #{u.saleId}</div>
                      </td>
                      <td>
                        {date(u.dueDate)}
                        {u.status === 'Unpaid' && (
                          <div
                            className={`subtle${days < 0 ? ' danger-text' : ''}`}
                          >
                            {days < 0
                              ? `${-days} day(s) overdue`
                              : days === 0
                                ? 'Due today'
                                : `in ${days} day(s)`}
                          </div>
                        )}
                      </td>
                      <td className="right num">{peso(u.amountDue)}</td>
                      <td>
                        <div className="paid-cell">
                          <span className="num">{peso(u.amountPaid)}</span>
                          <div className="progress" title={`${pct}% paid`}>
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="right num">
                        <strong>{peso(u.amountDue - u.amountPaid)}</strong>
                      </td>
                      <td>
                        <Badge
                          tone={u.status === 'Paid' ? 'success' : days < 0 ? 'danger' : 'warning'}
                        >
                          {u.status === 'Paid' ? 'Paid' : days < 0 ? 'Overdue' : 'Unpaid'}
                        </Badge>
                      </td>
                      <td className="right">
                        {u.status === 'Unpaid' ? (
                          <div className="row-actions">
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => setPaying(u)}
                            >
                              Record payment
                            </button>
                            <button
                              className="btn btn-ghost btn-icon"
                              title="Send SMS reminder"
                              aria-label="Send SMS reminder"
                              disabled={reminding === u.utangId}
                              onClick={() => remind(u)}
                            >
                              <Icon name="sms" size={16} />
                            </button>
                          </div>
                        ) : (
                          <span className="subtle">Settled</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {paying && (
        <PaymentForm
          utang={paying}
          customerName={customers.get(paying.customerId)?.customerName ?? ''}
          onClose={() => setPaying(null)}
          onSaved={() => {
            setPaying(null)
            reload()
          }}
        />
      )}
    </>
  )
}

/**
 * Records a payment. The backend expects the NEW TOTAL paid so far:
 * PATCH /utang/:id { amountPaid: alreadyPaid + paymentNow }
 */
function PaymentForm({
  utang,
  customerName,
  onClose,
  onSaved,
}: {
  utang: Utang
  customerName: string
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const balance = utang.amountDue - utang.amountPaid
  const [amount, setAmount] = useState(String(balance))
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const pay = Number(amount) || 0
  const newPaid = Math.round((utang.amountPaid + pay) * 100) / 100

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const updated = await api.patch<Utang>(`/utang/${utang.utangId}`, { amountPaid: newPaid })
      toast.success(
        updated.status === 'Paid' ? 'Utang fully paid' : 'Payment recorded',
        `${customerName}: ${peso(pay)} received`,
      )
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Record payment"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" form="payment-form" disabled={busy || pay <= 0}>
            {busy ? 'Saving…' : `Receive ${peso(pay)}`}
          </button>
        </>
      }
    >
      <form id="payment-form" className="form-grid" onSubmit={handleSubmit}>
        <dl className="details span-2">
          <div>
            <dt>Customer</dt>
            <dd>{customerName}</dd>
          </div>
          <div>
            <dt>Balance</dt>
            <dd className="num">{peso(balance)}</dd>
          </div>
        </dl>
        {error && (
          <div className="alert alert-danger span-2">
            <strong>{error.message}</strong>
            {error.errors.length > 0 && <span>{error.errors.join(' ')}</span>}
          </div>
        )}
        <label className="field span-2">
          <span>Amount received now (₱)</span>
          <input
            className="input num"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
          <span className="field-hint">
            {pay >= balance
              ? 'This pays the utang in full.'
              : `Remaining after this payment: ${peso(balance - pay)}`}
          </span>
        </label>
        <div className="quick-amounts span-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAmount(String(balance))}>
            Full balance
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setAmount(String(Math.round(balance * 50) / 100))}
          >
            Half
          </button>
        </div>
      </form>
    </Modal>
  )
}
