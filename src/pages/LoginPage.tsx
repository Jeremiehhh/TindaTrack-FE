import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/auth-context'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={from} replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(username.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Login failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <section className="login-brand">
        <div className="login-brand-inner">
          <div className="brand-mark">
            <img src="/favicon.svg" alt="" width={44} height={44} />
            <span>TindaTrack</span>
          </div>
          <h1>Your sari-sari store, minus the notebook.</h1>
          <p>
            Record sales, watch your stock, and keep track of every utang in
            one place.
          </p>
          <ul className="login-points">
            <li>Fast checkout with automatic totals</li>
            <li>Low stock alerts before items run out</li>
            <li>Utang records with payment tracking</li>
            <li>Daily and monthly sales reports</li>
          </ul>
        </div>
      </section>

      <section className="login-form-wrap">
        <form className="login-card" onSubmit={handleSubmit} noValidate>
          <div>
            <h2>Welcome back</h2>
            <p className="muted">Log in with your store account.</p>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              <strong>{error.message}</strong>
              {error.errors.length > 0 && <span>{error.errors.join(' ')}</span>}
            </div>
          )}

          <label className="field">
            <span>Username</span>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <button
            className="btn btn-primary btn-block btn-lg"
            disabled={busy || !username || !password}
          >
            {busy ? 'Logging in…' : 'Log in'}
          </button>

          <p className="subtle center">
            Owner and Cashier accounts are created by the store owner.
          </p>
        </form>
      </section>
    </div>
  )
}
