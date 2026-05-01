'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Check, Zap, CreditCard } from 'lucide-react'
import Cookies from 'js-cookie'

const PLANS = [
  { id: 'free', label: 'Gratuit', price: 0, color: 'border-gray-200',
    features: ['10 produits', '500 messages/mois', '100 clients', 'Support email'] },
  { id: 'starter', label: 'Starter', price: 15000, color: 'border-blue-200',
    features: ['50 produits', '2 000 messages/mois', '500 clients', 'Support prioritaire', 'Relances automatiques'] },
  { id: 'pro', label: 'Pro', price: 35000, color: 'border-green-400', popular: true,
    features: ['200 produits', '10 000 messages/mois', '2 000 clients', 'Support 24/7', 'Relances + promos', 'Analytics avancés'] },
  { id: 'enterprise', label: 'Enterprise', price: 75000, color: 'border-purple-300',
    features: ['Produits illimités', 'Messages illimités', 'Clients illimités', 'Gestionnaire dédié', 'API personnalisée', 'SLA garanti'] },
]

export default function SubscriptionPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  useEffect(() => {
    merchantAPI.getDashboard().then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  const currentPlan = data?.subscription?.plan || 'free'
  const usagePercent = data ? Math.round((data.subscription.messages_used / data.subscription.messages_limit) * 100) : 0

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} merchantName={data?.merchant?.name} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Mon abonnement</h1>
          <p className="text-gray-500 text-sm mt-1">Gérez votre plan et vos paiements</p>
        </div>

        {/* Usage actuel */}
        {data && (
          <div className="card mb-8">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Utilisation ce mois-ci</h2>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-gray-600">Messages envoyés</span>
                  <span className="font-medium text-gray-900">{data.subscription.messages_used} / {data.subscription.messages_limit}</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${usagePercent > 80 ? 'bg-red-500' : usagePercent > 60 ? 'bg-amber-500' : 'bg-green-500'}`}
                    style={{ width: `${Math.min(usagePercent, 100)}%` }} />
                </div>
                {usagePercent > 80 && (
                  <p className="text-xs text-red-500 mt-1">⚠️ Vous approchez de votre limite. Envisagez de passer à un plan supérieur.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Plans */}
        <div className="grid grid-cols-2 gap-5">
          {PLANS.map(plan => {
            const isCurrent = plan.id === currentPlan
            return (
              <div key={plan.id} className={`card border-2 ${isCurrent ? 'border-green-500 bg-green-50/50' : plan.color} relative`}>
                {plan.popular && !isCurrent && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 badge-green px-3 py-1 text-xs">Populaire</span>
                )}
                {isCurrent && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-500 text-white px-3 py-1 rounded-full text-xs font-medium">Plan actuel</span>
                )}
                <div className="mb-4">
                  <h3 className="font-semibold text-gray-900 text-lg">{plan.label}</h3>
                  <div className="text-2xl font-bold text-gray-900 mt-1">
                    {plan.price === 0 ? 'Gratuit' : `${fmt(plan.price)} FCFA`}
                    {plan.price > 0 && <span className="text-sm font-normal text-gray-400">/mois</span>}
                  </div>
                </div>
                <ul className="space-y-2.5 mb-6">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                      <Check size={14} className="text-green-500 flex-shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <button disabled className="w-full py-2 rounded-lg border border-green-200 text-green-700 text-sm font-medium bg-green-50 cursor-default">
                    Plan actif
                  </button>
                ) : (
                  <button className="btn-primary w-full flex items-center justify-center gap-2">
                    <Zap size={14} /> Passer à ce plan
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {/* Historique paiements */}
        <div className="card mt-8">
          <div className="flex items-center gap-2 mb-4">
            <CreditCard size={18} className="text-gray-500" />
            <h2 className="text-base font-semibold text-gray-900">Historique des paiements</h2>
          </div>
          <p className="text-gray-400 text-sm text-center py-6">Aucun paiement enregistré pour le moment.</p>
        </div>
      </main>
    </div>
  )
}
