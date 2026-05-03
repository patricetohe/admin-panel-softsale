'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { authAPI } from '@/lib/api'
import { useToast } from '@/components/shared/Toast'
import { MessageSquare, Loader, Mail, KeyRound, ArrowLeft } from 'lucide-react'

export default function ForgotPasswordPage() {
  const router = useRouter()
  const toast = useToast()
  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await authAPI.forgotPassword(email)
      if (data?._dev_token) {
        setToken(data._dev_token)
        toast.info('Token de dev injecté automatiquement (mode dev).')
      } else {
        toast.success('Si le compte existe, un lien a été envoyé par email.')
      }
      setStep('reset')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirm) return toast.error('Les mots de passe ne correspondent pas')
    if (newPassword.length < 8) return toast.error('Minimum 8 caractères')
    setLoading(true)
    try {
      await authAPI.resetPassword(token, newPassword)
      toast.success('Mot de passe réinitialisé. Reconnectez-vous.')
      router.push('/auth/login')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Token invalide ou expiré')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-green-500 rounded-2xl mb-4 shadow-lg">
            <MessageSquare size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">Mot de passe oublié</h1>
          <p className="text-gray-500 text-sm mt-1">Réinitialisez votre mot de passe en 2 étapes</p>
        </div>

        <div className="card shadow-sm">
          {step === 'email' ? (
            <form onSubmit={requestReset} className="space-y-4">
              <div className="flex items-center gap-2 mb-2 text-sm text-gray-700 font-medium">
                <Mail size={16} className="text-green-500" /> Étape 1 — Identifier votre compte
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="votre@email.com" />
              </div>
              <button type="submit" disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5">
                {loading && <Loader size={14} className="animate-spin" />} Envoyer le lien
              </button>
            </form>
          ) : (
            <form onSubmit={submitReset} className="space-y-4">
              <div className="flex items-center gap-2 mb-2 text-sm text-gray-700 font-medium">
                <KeyRound size={16} className="text-green-500" /> Étape 2 — Nouveau mot de passe
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Token de réinitialisation</label>
                <input type="text" required value={token} onChange={e => setToken(e.target.value)}
                  placeholder="Reçu par email" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Nouveau mot de passe</label>
                <input type="password" required minLength={8} value={newPassword}
                  onChange={e => setNewPassword(e.target.value)} placeholder="8 caractères minimum" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Confirmer</label>
                <input type="password" required minLength={8} value={confirm}
                  onChange={e => setConfirm(e.target.value)} placeholder="Répétez le mot de passe" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep('email')}
                  className="btn-secondary flex-1 flex items-center justify-center gap-2">
                  <ArrowLeft size={14} /> Retour
                </button>
                <button type="submit" disabled={loading}
                  className="btn-primary flex-1 flex items-center justify-center gap-2">
                  {loading && <Loader size={14} className="animate-spin" />} Réinitialiser
                </button>
              </div>
            </form>
          )}

          <p className="text-center text-sm text-gray-500 mt-4">
            <Link href="/auth/login" className="text-green-600 font-medium hover:underline">
              Retour à la connexion
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
