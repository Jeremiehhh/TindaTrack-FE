import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { Customer } from '../api/types'
import { useToast } from './toast-context'
import { Modal } from './ui'

/** Add / edit customer. POST /customers or PATCH /customers/:id */
export function CustomerForm({
  customer,
  onClose,
  onSaved,
}: {
  customer: Customer | null
  onClose: () => void
  onSaved: (customer: Customer) => void
}) {
  const toast = useToast()
  const [customerName, setName] = useState(customer?.customerName ?? '')
  const [phoneNumber, setPhone] = useState(customer?.phoneNumber ?? '09')
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const body = { customerName: customerName.trim(), phoneNumber: phoneNumber.trim() }
    try {
      const saved = customer
        ? await api.patch<Customer>(`/customers/${customer.customerId}`, body)
        : await api.post<Customer>('/customers', body)
      toast.success(customer ? 'Customer updated' : 'Customer added', saved.customerName)
      onSaved(saved)
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={customer ? 'Edit customer' : 'Add customer'}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" form="customer-form" disabled={busy}>
            {busy ? 'Saving…' : customer ? 'Save changes' : 'Add customer'}
          </button>
        </>
      }
    >
      <form id="customer-form" className="form-grid" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert-danger span-2">
            <strong>{error.message}</strong>
            {error.errors.length > 0 && <span>{error.errors.join(' ')}</span>}
          </div>
        )}
        <label className="field span-2">
          <span>Customer name</span>
          <input
            className="input"
            value={customerName}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Aling Nena"
            maxLength={100}
            required
            autoFocus
          />
        </label>
        <label className="field span-2">
          <span>Mobile number</span>
          <input
            className="input num"
            value={phoneNumber}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
            placeholder="09XXXXXXXXX"
            inputMode="numeric"
            required
          />
          <span className="field-hint">11 digits starting with 09. Used for SMS reminders.</span>
        </label>
      </form>
    </Modal>
  )
}
