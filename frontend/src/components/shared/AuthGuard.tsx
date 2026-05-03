'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'

const ADMIN_ROLES = ['super_admin', 'admin', 'support']

interface AuthGuardProps {
  role: 'admin' | 'merchant'
  children: React.ReactNode
}

export default function AuthGuard({ role, children }: AuthGuardProps) {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token = Cookies.get('access_token')
    const userRole = Cookies.get('user_role')

    if (!token) {
      router.replace('/auth/login')
      return
    }

    if (role === 'admin' && (!userRole || !ADMIN_ROLES.includes(userRole))) {
      router.replace('/merchant/dashboard')
      return
    }

    if (role === 'merchant' && userRole && ADMIN_ROLES.includes(userRole)) {
      router.replace('/admin/dashboard')
      return
    }

    setReady(true)
  }, [role, router])

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-400 animate-pulse">Chargement…</div>
      </div>
    )
  }

  return <>{children}</>
}
