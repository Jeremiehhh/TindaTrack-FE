import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ApiError } from '../api/client'
import { Icon } from './Icon'
import { ToastContext, type Toast, type ToastApi } from './toast-context'

let nextId = 1

/** Small pop-up messages in the corner ("Product saved", errors, ...). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (toast: Omit<Toast, 'id'>) => {
      const id = nextId++
      setToasts((list) => [...list.slice(-3), { ...toast, id }])
      setTimeout(() => dismiss(id), toast.kind === 'error' ? 6000 : 3500)
    },
    [dismiss],
  )

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, detail) => push({ kind: 'success', title, detail }),
      error: (error, fallback = 'Something went wrong.') => {
        if (error instanceof ApiError) {
          push({
            kind: 'error',
            title: error.message,
            detail: error.errors.join(' ') || undefined,
          })
        } else {
          push({
            kind: 'error',
            title: error instanceof Error ? error.message : String(error ?? fallback),
          })
        }
      },
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`} role="status">
            <Icon name={t.kind === 'success' ? 'check' : 'alert'} />
            <div className="toast-body">
              <strong>{t.title}</strong>
              {t.detail && <span>{t.detail}</span>}
            </div>
            <button
              className="btn btn-ghost btn-icon"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
