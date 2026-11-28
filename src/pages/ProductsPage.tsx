import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { Product } from '../api/types'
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
import { peso } from '../lib/format'
import { useApi } from '../lib/useApi'

type Filter = 'all' | 'low'

function stockBadge(p: Product) {
  if (p.stockQty === 0) return <Badge tone="danger">Out of stock</Badge>
  if (p.stockQty <= p.reorderLevel) return <Badge tone="warning">Low stock</Badge>
  return <Badge tone="success">In stock</Badge>
}

export default function ProductsPage() {
  const { isOwner } = useAuth()
  const toast = useToast()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [restocking, setRestocking] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useApi(
    () =>
      api.get<Product[]>('/products', {
        lowStock: filter === 'low' ? true : undefined,
      }),
    [filter],
  )

  const products = (data ?? []).filter((p) =>
    p.productName.toLowerCase().includes(search.trim().toLowerCase()),
  )

  async function handleDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await api.delete(`/products/${deleting.productId}`)
      toast.success('Product deleted', deleting.productName)
      setDeleting(null)
      reload()
    } catch (err) {
      toast.error(err)
      setDeleting(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Items the store sells, with their price and stock."
        actions={
          isOwner && (
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={16} /> Add product
            </button>
          )
        }
      />

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={16} />
          <input
            className="input"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="chips" role="tablist">
          <button
            className={`chip${filter === 'all' ? ' active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All products
          </button>
          <button
            className={`chip${filter === 'low' ? ' active' : ''}`}
            onClick={() => setFilter('low')}
          >
            Low stock
          </button>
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
        ) : products.length === 0 ? (
          <EmptyState title="No products found">
            {search ? 'Try a different search.' : 'Add your first product to get started.'}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="right">Price</th>
                  <th className="right">Stock</th>
                  <th className="right">Reorder at</th>
                  <th>Status</th>
                  {isOwner && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.productId}>
                    <td>
                      <strong>{p.productName}</strong>
                      <div className="subtle">ID {p.productId}</div>
                    </td>
                    <td className="right num">{peso(p.price)}</td>
                    <td className="right num">
                      <strong>{p.stockQty}</strong>
                    </td>
                    <td className="right num muted">{p.reorderLevel}</td>
                    <td>{stockBadge(p)}</td>
                    {isOwner && (
                      <td className="right">
                        <div className="row-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => setRestocking(p)}
                          >
                            <Icon name="plus" size={14} /> Restock
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Edit"
                            aria-label={`Edit ${p.productName}`}
                            onClick={() => setEditing(p)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon danger-hover"
                            title="Delete"
                            aria-label={`Delete ${p.productName}`}
                            onClick={() => setDeleting(p)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <ProductForm
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}

      {restocking && (
        <RestockForm
          product={restocking}
          onClose={() => setRestocking(null)}
          onSaved={() => {
            setRestocking(null)
            reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete product?"
          message={
            <>
              <strong>{deleting.productName}</strong> will be removed. Products that
              were already sold cannot be deleted.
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

/** Add / edit product dialog. POST /products or PATCH /products/:id */
function ProductForm({
  product,
  onClose,
  onSaved,
}: {
  product: Product | null
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [form, setForm] = useState({
    productName: product?.productName ?? '',
    price: product ? String(product.price) : '',
    stockQty: product ? String(product.stockQty) : '0',
    reorderLevel: product ? String(product.reorderLevel) : '5',
  })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const body = {
      productName: form.productName.trim(),
      price: Number(form.price),
      stockQty: Number(form.stockQty),
      reorderLevel: Number(form.reorderLevel),
    }
    try {
      if (product) {
        await api.patch(`/products/${product.productId}`, body)
        toast.success('Product updated', body.productName)
      } else {
        await api.post('/products', body)
        toast.success('Product added', body.productName)
      }
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={product ? 'Edit product' : 'Add product'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="btn btn-primary" form="product-form" disabled={busy}>
            {busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}
          </button>
        </>
      }
    >
      <form id="product-form" className="form-grid" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert-danger span-2">
            <strong>{error.message}</strong>
            {error.errors.length > 0 && <span>{error.errors.join(' ')}</span>}
          </div>
        )}
        <label className="field span-2">
          <span>Product name</span>
          <input
            className="input"
            value={form.productName}
            onChange={set('productName')}
            placeholder="e.g. Lucky Me Pancit Canton"
            maxLength={100}
            required
            autoFocus
          />
        </label>
        <label className="field">
          <span>Price (₱)</span>
          <input
            className="input"
            type="number"
            min="0.01"
            step="0.01"
            value={form.price}
            onChange={set('price')}
            required
          />
        </label>
        <label className="field">
          <span>Stock quantity</span>
          <input
            className="input"
            type="number"
            min="0"
            step="1"
            value={form.stockQty}
            onChange={set('stockQty')}
            required
          />
        </label>
        <label className="field span-2">
          <span>Reorder level</span>
          <input
            className="input"
            type="number"
            min="0"
            step="1"
            value={form.reorderLevel}
            onChange={set('reorderLevel')}
            required
          />
          <span className="field-hint">
            The product shows as "Low stock" when the stock reaches this number.
          </span>
        </label>
      </form>
    </Modal>
  )
}

/** Adds pieces to the stock. Uses PATCH /products/:id with the new stockQty. */
function RestockForm({
  product,
  onClose,
  onSaved,
}: {
  product: Product
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [amount, setAmount] = useState('12')
  const [busy, setBusy] = useState(false)
  const added = Math.max(0, Math.floor(Number(amount) || 0))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.patch(`/products/${product.productId}`, {
        stockQty: product.stockQty + added,
      })
      toast.success('Stock updated', `${product.productName}: ${product.stockQty + added} pcs`)
      onSaved()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Restock product"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="btn btn-primary" form="restock-form" disabled={busy || added < 1}>
            {busy ? 'Saving…' : `Add ${added} pcs`}
          </button>
        </>
      }
    >
      <form id="restock-form" className="form-grid" onSubmit={handleSubmit}>
        <p className="span-2">
          <strong>{product.productName}</strong>
          <span className="muted"> · currently {product.stockQty} pcs</span>
        </p>
        <label className="field span-2">
          <span>Pieces to add</span>
          <input
            className="input"
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
          <span className="field-hint">
            New stock: {product.stockQty + added} pcs
          </span>
        </label>
      </form>
    </Modal>
  )
}
