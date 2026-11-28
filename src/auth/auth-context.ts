import { createContext, useContext } from 'react'
import type { User } from '../api/types'

export interface AuthState {
  /** The logged-in user, or null when logged out. */
  user: User | null
  /** False while the saved token is still being checked on page load. */
  ready: boolean
  isOwner: boolean
  login: (username: string, password: string) => Promise<User>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
