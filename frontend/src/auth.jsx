import { createContext, useContext, useState } from 'react'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('mt_user')) } catch { return null }
  })
  const signIn = ({ token, user }) => {
    localStorage.setItem('mt_token', token)
    localStorage.setItem('mt_user', JSON.stringify(user))
    setUser(user)
  }
  const signOut = () => {
    localStorage.removeItem('mt_token')
    localStorage.removeItem('mt_user')
    setUser(null)
  }
  return <AuthCtx.Provider value={{ user, signIn, signOut }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)

export const homeFor = (role) => ({ base: '/base', police: '/police', officer: '/officer' }[role] || '/')
