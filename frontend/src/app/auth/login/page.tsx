'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authAPI } from '@/lib/api'
import Cookies from 'js-cookie'
import { MessageSquare, Loader } from 'lucide-react'
import Link from 'next/link'

export default function LoginPage() {
  const router = useRouter()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await authAPI.login(form.email, form.password)
      Cookies.set('access_token', data.access_token, { expires: 1 })
      Cookies.set('refresh_token', data.refresh_token, { expires: 30 })
      Cookies.set('user_role', data.user.role, { expires: 1 })
      Cookies.set('user_name', data.user.name, { expires: 1 })
      if (['super_admin', 'admin', 'support'].includes(data.user.role)) {
        router.push('/admin/dashboard')
      } else {
        router.push('/merchant/dashboard')
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-green-500 rounded-2xl mb-4 shadow-lg">
            <MessageSquare size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">WA Commerce</h1>
          <p className="text-gray-500 text-sm mt-1">Vendez via WhatsApp avec l'IA</p>
        </div>

        <div className="card shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Connexion</h2>
          {error && (
            <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">{error}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
              <input type="email" required value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="votre@email.com" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Mot de passe</label>
              <input type="password" required value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="••••••••" />
            </div>
            <div className="flex items-center justify-end">
              <Link href="/auth/forgot-password" className="text-xs text-green-600 hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
            <button type="submit" disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5">
              {loading ? <Loader size={16} className="animate-spin" /> : null}
              Se connecter
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">
            Pas encore de compte ?{' '}
            <Link href="/auth/register" className="text-green-600 font-medium hover:underline">Créer un compte</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
