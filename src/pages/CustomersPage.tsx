import { useDeferredValue, useState } from 'react'
import { api } from '../api/client'
import type { Customer, Utang } from '../api/types'
import { useAuth } from '../auth/auth-context'
import { CustomerForm } from '../components/CustomerForm'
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
import { date, daysUntil, peso } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function CustomersPage() {
  const { isOwner } = useAuth()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)
  const [viewing, setViewing] = useState<Customer | null>(null)
  const [deleting, setDeleting] = useState<Customer | null>(null)
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([
        api.get<Customer[]>('/customers', { search: query }),
        api.get<Utang[]>('/utang', { status: 'Unpaid' }),
      ]),
    [query],
  )

  const customers = data?.[0] ?? []
  const balances = new Map<number, number>()
  for (const u of data?.[1] ?? []) {
    balances.set(u.customerId, (balances.get(u.customerId) ?? 0) + u.amountDue - u.amountPaid)
  }

  async function handleDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await api.delete(`/customers/${deleting.customerId}`)
      toast.success('Customer deleted', deleting.customerName)
      reload()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
      setDeleting(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Regular customers, including those who buy on utang."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> Add customer
          </button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={16} />
          <input
            className="input"
            placeholder="Search by name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="subtle">{customers.length} customer(s)</span>
      </div>

      <section className="card card-flush">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div className="alert alert-danger m-16">
            <strong>{error.message}</strong>
            <span>{error.errors.join(' ')}</span>
          </div>
        ) : customers.length === 0 ? (
          <EmptyState icon="users" title="No customers found">
            {query ? 'Try a different name.' : 'Add a customer to record utang sales.'}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Mobile number</th>
                  <th className="right">Unpaid balance</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const balance = balances.get(c.customerId) ?? 0
                  return (
                    <tr key={c.customerId}>
                      <td>
                        <div className="person">
                          <div className="avatar avatar-soft">
                            {c.customerName.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <strong>{c.customerName}</strong>
                            <div className="subtle">ID {c.customerId}</div>
                          </div>
                        </div>
                      </td>
                      <td className="num">{c.phoneNumber}</td>
                      <td className="right">
                        {balance > 0 ? (
                          <Badge tone="warning">{peso(balance)}</Badge>
                        ) : (
                          <span className="subtle">None</span>
                        )}
                      </td>
                      <td className="right">
                        <div className="row-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => setViewing(c)}
                          >
                            <Icon name="eye" size={14} /> Utang
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Edit"
                            aria-label={`Edit ${c.customerName}`}
                            onClick={() => setEditing(c)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          {isOwner && (
                            <button
                              className="btn btn-ghost btn-icon danger-hover"
                              title="Delete"
                              aria-label={`Delete ${c.customerName}`}
                              onClick={() => setDeleting(c)}
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <CustomerForm
          customer={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}

      {viewing && <CustomerUtang customer={viewing} onClose={() => setViewing(null)} />}

      {deleting && (
        <ConfirmDialog
          title="Delete customer?"
          message={
            <>
              <strong>{deleting.customerName}</strong> will be removed. Customers with
              recorded sales cannot be deleted.
            </>
          }
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}

/** A customer's utang history. GET /customers/:id/utang */
function CustomerUtang({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { data, loading, error } = useApi(
    () => api.get<Utang[]>(`/customers/${customer.customerId}/utang`),
    [customer.customerId],
  )
  const records = data ?? []
  const balance = records.reduce((sum, u) => sum + u.amountDue - u.amountPaid, 0)

  return (
    <Modal title={customer.customerName} onClose={onClose} size="lg">
      <dl className="details">
        <div>
          <dt>Mobile number</dt>
          <dd className="num">{customer.phoneNumber}</dd>
        </div>
        <div>
          <dt>Unpaid balance</dt>
          <dd className="num">{peso(balance)}</dd>
        </div>
      </dl>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="alert alert-danger">{error.message}</div>
      ) : records.length === 0 ? (
        <EmptyState icon="wallet" title="No utang records">
          This customer has not bought on utang yet.
        </EmptyState>
      ) : (
        <div className="table-wrap card card-flush">
          <table className="table">
            <thead>
              <tr>
                <th>Sale</th>
                <th>Due date</th>
                <th className="right">Amount due</th>
                <th className="right">Paid</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {records.map((u) => {
                const days = daysUntil(u.dueDate)
                return (
                  <tr key={u.utangId}>
                    <td>#{u.saleId}</td>
                    <td>
                      {date(u.dueDate)}
                      {u.status === 'Unpaid' && days < 0 && (
                        <div className="subtle danger-text">{-days} day(s) overdue</div>
                      )}
                    </td>
                    <td className="right num">{peso(u.amountDue)}</td>
                    <td className="right num">{peso(u.amountPaid)}</td>
                    <td>
                      <Badge tone={u.status === 'Paid' ? 'success' : 'warning'}>{u.status}</Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
