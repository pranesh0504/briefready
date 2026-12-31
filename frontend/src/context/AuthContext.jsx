import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fetchCurrentUser, loginAccount, registerAccount } from '../api/authApi'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('briefready_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const data = await fetchCurrentUser()
      setUser(data.user)
    } catch {
      localStorage.removeItem('briefready_token')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUser()
    const onUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('briefready:unauthorized', onUnauthorized)
    return () => window.removeEventListener('briefready:unauthorized', onUnauthorized)
  }, [loadUser])

  const login = useCallback(async (email, password) => {
    const data = await loginAccount({ email, password })
    localStorage.setItem('briefready_token', data.accessToken)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (name, email, password) => {
    const data = await registerAccount({ name, email, password })
    localStorage.setItem('briefready_token', data.accessToken)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('briefready_token')
    setUser(null)
  }, [])

  const refreshUser = useCallback((updatedUser) => {
    setUser(updatedUser)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
