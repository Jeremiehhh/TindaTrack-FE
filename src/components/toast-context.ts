import { createContext, useContext } from 'react'

export interface Toast {
  id: number
  kind: 'success' | 'error'
  title: string
  detail?: string
}

export interface ToastApi {
  success: (title: string, detail?: string) => void
  /** Shows an error; accepts an ApiError, an Error, or a plain message. */
  error: (error: unknown, fallback?: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside <ToastProvider>')
  return value
}
