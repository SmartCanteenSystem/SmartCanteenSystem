import { createContext, useContext, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from '../api/client'
import { CUSTOMER_ROLES } from '../lib/format'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(getStoredToken())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function restore() {
      if (!token) {
        if (active) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const profile = await api.me(token)
        if (active) setUser(profile)
      } catch {
        setStoredToken(null)
        if (active) {
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restore()
    return () => {
      active = false
    }
  }, [token])

  async function login(credentials) {
    const result = await api.login(credentials)
    setStoredToken(result.accessToken)
    setToken(result.accessToken)
    setUser(result.user)
    return result.user
  }

  async function register(payload) {
    const result = await api.register(payload)
    setStoredToken(result.accessToken)
    setToken(result.accessToken)
    setUser(result.user)
    return result.user
  }

  async function logout() {
    try {
      if (token) await api.logout(token)
    } finally {
      setStoredToken(null)
      setToken(null)
      setUser(null)
    }
  }

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'ADMINISTRATOR',
    isStaff: user?.role === 'STAFF',
    isCustomer: CUSTOMER_ROLES.includes(user?.role),
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
