import { useMemo, useState } from 'react'
import { api } from '../api/client'
import type { Customer, PaymentType, Product, Sale } from '../api/types'
import { CustomerForm } from '../components/CustomerForm'
import { Icon } from '../components/Icon'
import { useToast } from '../components/toast-context'
import { Badge, EmptyState, Loading, Modal, PageHeader } from '../components/ui'
import { addDays, date, dateTime, peso, todayManila } from '../lib/format'
import { useApi } from '../lib/useApi'

interface CartLine {
  product: Product
  quantity: number
}

/** Point of sale: pick products, choose Cash or Utang, record the sale. */
export default function PosPage() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [paymentType, setPaymentType] = useState<PaymentType>('Cash')
  const [customerId, setCustomerId] = useState('')
  const [dueDate, setDueDate] = useState(addDays(todayManila(), 7))
  const [cashReceived, setCashReceived] = useState('')
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<{ sale: Sale; lines: CartLine[]; cash: number } | null>(
    null,
  )

  const products = useApi(() => api.get<Product[]>('/products'), [])
  const customers = useApi(() => api.get<Customer[]>('/customers'), [])

  const visible = (products.data ?? []).filter((p) =>
    p.productName.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const total = useMemo(
    () => cart.reduce((sum, l) => sum + Math.round(l.product.price * 100) * l.quantity, 0) / 100,
    [cart],
  )
  const itemCount = cart.reduce((sum, l) => sum + l.quantity, 0)
  const cash = Number(cashReceived) || 0
  const change = cash - total

  function qtyInCart(productId: number) {
    return cart.find((l) => l.product.productId === productId)?.quantity ?? 0
  }

  function add(product: Product) {
    if (qtyInCart(product.productId) >= product.stockQty) {
      toast.error(`Only ${product.stockQty} pcs of ${product.productName} left.`)
      return
    }
    setCart((lines) =>
      lines.some((l) => l.product.productId === product.productId)
        ? lines.map((l) =>
            l.product.productId === product.productId ? { ...l, quantity: l.quantity + 1 } : l,
          )
        : [...lines, { product, quantity: 1 }],
    )
  }

  function setQty(productId: number, quantity: number) {
    setCart((lines) =>
      lines
        .map((l) =>
          l.product.productId === productId
            ? { ...l, quantity: Math.min(Math.max(quantity, 0), l.product.stockQty) }
            : l,
        )
        .filter((l) => l.quantity > 0),
    )
  }

  function reset() {
    setCart([])
    setPaymentType('Cash')
    setCustomerId('')
    setCashReceived('')
    setDueDate(addDays(todayManila(), 7))
  }

  const problem =
    cart.length === 0
      ? 'Add products to the cart.'
      : paymentType === 'Utang' && !customerId
        ? 'Choose the customer for this utang.'
        : paymentType === 'Utang' && !dueDate
          ? 'Set the due date.'
          : paymentType === 'Cash' && cashReceived !== '' && change < 0
            ? 'Cash received is less than the total.'
            : null

  async function completeSale() {
    if (problem) return
    setBusy(true)
    try {
      const sale = await api.post<Sale>('/sales', {
        paymentType,
        customerId: customerId ? Number(customerId) : undefined,
        dueDate: paymentType === 'Utang' ? dueDate : undefined,
        items: cart.map((l) => ({ productId: l.product.productId, quantity: l.quantity })),
      })
      setReceipt({ sale, lines: cart, cash })
      toast.success(`Sale #${sale.saleId} recorded`, peso(sale.totalAmount))
      reset()
      products.reload()
    } catch (err) {
      toast.error(err)
      products.reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="New sale" subtitle="Tap a product to add it to the cart." />

      <div className="pos">
        <section className="pos-products">
          <div className="search">
            <Icon name="search" size={16} />
            <input
              className="input"
              placeholder="Search products…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>

          {products.loading && !products.data ? (
            <Loading />
          ) : visible.length === 0 ? (
            <EmptyState title="No products found" />
          ) : (
            <div className="product-grid">
              {visible.map((p) => {
                const inCart = qtyInCart(p.productId)
                const left = p.stockQty - inCart
                return (
                  <button
                    key={p.productId}
                    className={`product-tile${inCart ? ' in-cart' : ''}`}
                    onClick={() => add(p)}
                    disabled={left <= 0}
                  >
                    {inCart > 0 && <span className="tile-qty">{inCart}</span>}
                    <span className="tile-name">{p.productName}</span>
                    <span className="tile-price num">{peso(p.price)}</span>
                    <span className={`tile-stock${p.stockQty <= p.reorderLevel ? ' low' : ''}`}>
                      {p.stockQty === 0 ? 'Out of stock' : `${left} left`}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <aside className="card pos-cart">
          <div className="card-header">
            <h2>Cart</h2>
            {cart.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => setCart([])}>
                Clear
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <EmptyState icon="cart" title="Cart is empty">
              Products you tap will appear here.
            </EmptyState>
          ) : (
            <ul className="cart-lines">
              {cart.map((l) => (
                <li key={l.product.productId}>
                  <div className="cart-line-info">
                    <strong>{l.product.productName}</strong>
                    <span className="subtle num">
                      {peso(l.product.price)} × {l.quantity}
                    </span>
                  </div>
                  <div className="stepper">
                    <button
                      onClick={() => setQty(l.product.productId, l.quantity - 1)}
                      aria-label="Less"
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <input
                      value={l.quantity}
                      inputMode="numeric"
                      aria-label="Quantity"
                      onChange={(e) =>
                        setQty(l.product.productId, Number(e.target.value.replace(/\D/g, '')) || 0)
                      }
                    />
                    <button
                      onClick={() => setQty(l.product.productId, l.quantity + 1)}
                      disabled={l.quantity >= l.product.stockQty}
                      aria-label="More"
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                  <strong className="cart-line-total num">
                    {peso((Math.round(l.product.price * 100) * l.quantity) / 100)}
                  </strong>
                </li>
              ))}
            </ul>
          )}

          <div className="pay-section">
            <div className="segmented" role="radiogroup" aria-label="Payment type">
              {(['Cash', 'Utang'] as const).map((type) => (
                <button
                  key={type}
                  role="radio"
                  aria-checked={paymentType === type}
                  className={paymentType === type ? 'active' : ''}
                  onClick={() => setPaymentType(type)}
                >
                  <Icon name={type === 'Cash' ? 'wallet' : 'receipt'} size={16} />
                  {type === 'Cash' ? 'Cash' : 'Utang (pay later)'}
                </button>
              ))}
            </div>

            {paymentType === 'Utang' ? (
              <div className="form-grid">
                <label className="field span-2">
                  <span>Customer</span>
                  <div className="input-row">
                    <select
                      className="input"
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                    >
                      <option value="">Select a customer…</option>
                      {(customers.data ?? []).map((c) => (
                        <option key={c.customerId} value={c.customerId}>
                          {c.customerName} ({c.phoneNumber})
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn btn-secondary btn-icon-lg"
                      type="button"
                      title="New customer"
                      aria-label="New customer"
                      onClick={() => setAddingCustomer(true)}
                    >
                      <Icon name="plus" size={16} />
                    </button>
                  </div>
                </label>
                <label className="field span-2">
                  <span>Due date</span>
                  <input
                    className="input"
                    type="date"
                    min={todayManila()}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <label className="field">
                <span>Cash received (optional)</span>
                <input
                  className="input num"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                />
              </label>
            )}
          </div>

          <div className="totals">
            <div>
              <span className="muted">Items</span>
              <span className="num">{itemCount}</span>
            </div>
            {paymentType === 'Cash' && cashReceived !== '' && (
              <div>
                <span className="muted">Change</span>
                <span className={`num${change < 0 ? ' danger-text' : ''}`}>{peso(change)}</span>
              </div>
            )}
            <div className="grand-total">
              <span>Total</span>
              <span className="num">{peso(total)}</span>
            </div>
          </div>

          <button
            className="btn btn-primary btn-block btn-lg"
            onClick={completeSale}
            disabled={busy || !!problem}
            title={problem ?? undefined}
          >
            {busy ? 'Saving…' : `Complete sale · ${peso(total)}`}
          </button>
          {problem && cart.length > 0 && <p className="subtle center">{problem}</p>}
        </aside>
      </div>

      {addingCustomer && (
        <CustomerForm
          customer={null}
          onClose={() => setAddingCustomer(false)}
          onSaved={(c) => {
            setAddingCustomer(false)
            customers.reload()
            setCustomerId(String(c.customerId))
          }}
        />
      )}

      {receipt && (
        <Receipt
          {...receipt}
          customer={(customers.data ?? []).find((c) => c.customerId === receipt.sale.customerId)}
          onClose={() => setReceipt(null)}
        />
      )}
    </>
  )
}

function Receipt({
  sale,
  lines,
  cash,
  customer,
  onClose,
}: {
  sale: Sale
  lines: CartLine[]
  cash: number
  customer?: Customer
  onClose: () => void
}) {
  const names = new Map(lines.map((l) => [l.product.productId, l.product.productName]))
  return (
    <Modal
      title="Sale recorded"
      onClose={onClose}
      size="sm"
      footer={
        <button className="btn btn-primary btn-block" onClick={onClose} autoFocus>
          New sale
        </button>
      }
    >
      <div className="receipt">
        <div className="receipt-head">
          <div className="receipt-check">
            <Icon name="check" size={22} />
          </div>
          <strong>Sale #{sale.saleId}</strong>
          <span className="subtle">{dateTime(sale.saleDate)}</span>
        </div>
        <ul className="receipt-lines">
          {(sale.items ?? []).map((item) => (
            <li key={item.saleItemId}>
              <span>
                {names.get(item.productId) ?? `Product #${item.productId}`}
                <span className="subtle num">
                  {' '}
                  {item.quantity} × {peso(item.unitPrice)}
                </span>
              </span>
              <span className="num">{peso(item.subtotal)}</span>
            </li>
          ))}
        </ul>
        <div className="receipt-total">
          <span>Total</span>
          <strong className="num">{peso(sale.totalAmount)}</strong>
        </div>
        {sale.paymentType === 'Cash' ? (
          cash > 0 && (
            <div className="receipt-meta">
              <span>Cash {peso(cash)}</span>
              <span>Change {peso(cash - sale.totalAmount)}</span>
            </div>
          )
        ) : (
          <div className="receipt-meta">
            <Badge tone="warning">Utang</Badge>
            <span>
              {customer?.customerName} · due {sale.utang ? date(sale.utang.dueDate) : ''}
            </span>
          </div>
        )}
      </div>
    </Modal>
  )
}
