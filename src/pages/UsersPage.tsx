import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { Role, User } from '../api/types'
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
import { useApi } from '../lib/useApi'

/** Owner-only: manage the store's Owner and Cashier accounts. */
export default function UsersPage() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useApi(() => api.get<User[]>('/users'), [])

  async function handleDelete() {
    if (!deleting) return
    setBusy(true)
    try {
      await api.delete(`/users/${deleting.userId}`)
      toast.success('Account deleted', deleting.fullName)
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
        title="Users"
        subtitle="Owner and cashier accounts that can log in."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> Add account
          </button>
        }
      />

      <section className="card card-flush">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div className="alert alert-danger m-16">{error.message}</div>
        ) : !data || data.length === 0 ? (
          <EmptyState icon="userCog" title="No accounts" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => {
                  const isMe = u.userId === me?.userId
                  return (
                    <tr key={u.userId}>
                      <td>
                        <div className="person">
                          <div className="avatar avatar-soft">
                            {u.fullName.slice(0, 1).toUpperCase()}
                          </div>
                          <strong>
                            {u.fullName} {isMe && <span className="subtle">(you)</span>}
                          </strong>
                        </div>
                      </td>
                      <td className="num">{u.username}</td>
                      <td>
                        <Badge tone={u.role === 'Owner' ? 'brand' : 'neutral'}>{u.role}</Badge>
                      </td>
                      <td className="right">
                        <div className="row-actions">
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Edit"
                            aria-label={`Edit ${u.fullName}`}
                            onClick={() => setEditing(u)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon danger-hover"
                            title={isMe ? 'You cannot delete your own account' : 'Delete'}
                            aria-label={`Delete ${u.fullName}`}
                            disabled={isMe}
                            onClick={() => setDeleting(u)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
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

      <div className="alert alert-info">
        <strong>Passwords are never shown.</strong>
        <span>
          They are stored as secure bcrypt hashes. To change one, edit the account and type a new
          password.
        </span>
      </div>

      {editing && (
        <UserForm
          user={editing === 'new' ? null : editing}
          isMe={editing !== 'new' && editing.userId === me?.userId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete account?"
          message={
            <>
              <strong>{deleting.fullName}</strong> will no longer be able to log in. Accounts that
              already recorded sales cannot be deleted.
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

/** New account: POST /auth/register. Edit: PATCH /users/:id */
function UserForm({
  user,
  isMe,
  onClose,
  onSaved,
}: {
  user: User | null
  isMe: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  const [role, setRole] = useState<Role>(user?.role ?? 'Cashier')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (user) {
        await api.patch(`/users/${user.userId}`, {
          fullName: fullName.trim(),
          username: username.trim(),
          ...(isMe ? {} : { role }),
          ...(password ? { password } : {}),
        })
        toast.success('Account updated', fullName)
      } else {
        await api.post('/auth/register', {
          fullName: fullName.trim(),
          username: username.trim(),
          password,
          role,
        })
        toast.success('Account created', `${fullName} can now log in as ${username}.`)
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
      title={user ? 'Edit account' : 'Add account'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" form="user-form" disabled={busy}>
            {busy ? 'Saving…' : user ? 'Save changes' : 'Create account'}
          </button>
        </>
      }
    >
      <form id="user-form" className="form-grid" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert-danger span-2">
            <strong>{error.message}</strong>
            {error.errors.length > 0 && <span>{error.errors.join(' ')}</span>}
          </div>
        )}
        <label className="field span-2">
          <span>Full name</span>
          <input
            className="input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={100}
            required
            autoFocus
          />
        </label>
        <label className="field">
          <span>Username</span>
          <input
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="off"
            required
          />
          <span className="field-hint">4–30 letters, numbers, _ or .</span>
        </label>
        <label className="field">
          <span>Role</span>
          <select
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            disabled={isMe}
          >
            <option value="Cashier">Cashier</option>
            <option value="Owner">Owner</option>
          </select>
          {isMe && <span className="field-hint">You cannot change your own role.</span>}
        </label>
        <label className="field span-2">
          <span>{user ? 'New password (optional)' : 'Password'}</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required={!user}
            placeholder={user ? 'Leave blank to keep the current password' : ''}
          />
          <span className="field-hint">At least 8 characters.</span>
        </label>
      </form>
    </Modal>
  )
}
