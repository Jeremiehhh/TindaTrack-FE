import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from '../api/client'
import type { LoginResponse, User } from '../api/types'
import { AuthContext, type AuthState } from './auth-context'

/**
 * Keeps track of who is logged in.
 * - login(): POST /auth/login, saves the JWT in localStorage
 * - on page load: checks the saved token with GET /auth/profile
 * - logout(): forgets the token (also happens on any 401 response)
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!getToken())

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    if (!getToken()) return
    api
      .get<User>('/auth/profile')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true))
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const result = await api.post<LoginResponse>('/auth/login', {
      username,
      password,
    })
    setToken(result.accessToken)
    setUser(result.user)
    return result.user
  }, [])

  const value = useMemo<AuthState>(
    () => ({ user, ready, isOwner: user?.role === 'Owner', login, logout }),
    [user, ready, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
