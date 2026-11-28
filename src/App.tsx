import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/auth-context'
import { RequireAuth } from './auth/RequireAuth'
import LoginPage from './pages/LoginPage'

function Home() {
  const { user, logout } = useAuth()
  return (
    <main className="center-screen">
      <h1>Hello, {user?.fullName}</h1>
      <p className="muted">Logged in as {user?.role}</p>
      <button className="btn btn-secondary" onClick={logout}>
        Log out
      </button>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <Home />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
