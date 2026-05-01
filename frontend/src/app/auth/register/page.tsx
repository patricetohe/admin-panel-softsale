'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authAPI } from '@/lib/api'
import { MessageSquare, Loader, Check } from 'lucide-react'
import Link from 'next/link'

const PLANS = [
  { id: 'free', label: 'Gratuit', price: '0 FCFA', limit: '10 produits, 500 messages/mois' },
  { id: 'starter', label: 'Starter', price: '15 000 FCFA/mois', limit: '50 produits, 2000 messages/mois' },
  { id: 'pro', label: 'Pro', price: '35 000 FCFA/mois', limit: '200 produits, 10 000 messages/mois', popular: true },
]

export default function RegisterPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({ email: '', password: '', full_name: '', merchant_name: '', phone_number: '', plan: 'free' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await authAPI.register(form)
      router.push('/auth/login?registered=1')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Erreur lors de la création du compte')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-green-500 rounded-2xl mb-4">
            <MessageSquare size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">Créer votre boutique</h1>
          <div className="flex items-center justify-center gap-2 mt-3">
            {[1, 2].map(s => (
              <div key={s} className={`w-2 h-2 rounded-full ${step >= s ? 'bg-green-500' : 'bg-gray-200'}`} />
            ))}
          </div>
        </div>

        <div className="card shadow-sm">
          {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">{error}</div>}

          <form onSubmit={step === 1 ? (e) => { e.preventDefault(); setStep(2) } : handleSubmit}>
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold mb-4">Votre compte</h2>
                <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom complet</label>
                  <input type="text" required value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Koffi Amega" /></div>
                <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
                  <input type="email" required value={form.email} onChange={e => set('email', e.target.value)} placeholder="koffi@boutique.tg" /></div>
                <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Mot de passe</label>
                  <input type="password" required minLength={8} value={form.password} onChange={e => set('password', e.target.value)} placeholder="8 caractères minimum" /></div>
                <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom de votre boutique</label>
                  <input type="text" required value={form.merchant_name} onChange={e => set('merchant_name', e.target.value)} placeholder="Boutique Koffi Lomé" /></div>
                <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Numéro de téléphone</label>
                  <input type="text" required value={form.phone_number} onChange={e => set('phone_number', e.target.value)} placeholder="+22890000000" /></div>
                <button type="submit" className="btn-primary w-full py-2.5">Continuer</button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold mb-4">Choisissez votre plan</h2>
                {PLANS.map(plan => (
                  <label key={plan.id} className={`block border-2 rounded-xl p-4 cursor-pointer transition-all ${form.plan === plan.id ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
                    <input type="radio" name="plan" value={plan.id} checked={form.plan === plan.id} onChange={() => set('plan', plan.id)} className="sr-only" />
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-medium text-gray-900 flex items-center gap-2">
                          {plan.label}
                          {plan.popular && <span className="badge-green text-xs">Populaire</span>}
                        </div>
                        <div className="text-sm text-gray-500 mt-0.5">{plan.limit}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-gray-900 text-sm">{plan.price}</div>
                        {form.plan === plan.id && <Check size={16} className="text-green-500 ml-auto mt-1" />}
                      </div>
                    </div>
                  </label>
                ))}
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1">Retour</button>
                  <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
                    {loading ? <Loader size={16} className="animate-spin" /> : null}
                    Créer mon compte
                  </button>
                </div>
              </div>
            )}
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">
            Déjà un compte ? <Link href="/auth/login" className="text-green-600 font-medium hover:underline">Se connecter</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
