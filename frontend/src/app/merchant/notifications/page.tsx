'use client'
import Sidebar from '@/components/shared/Sidebar'
import { Bell, ShoppingCart, Clock, Zap } from 'lucide-react'
import Cookies from 'js-cookie'

const RELANCE_TYPES = [
  { id: 'abandoned_cart', label: 'Panier abandonné', desc: 'Relancer les clients qui ont ajouté des produits sans finaliser', icon: ShoppingCart, color: 'bg-orange-100 text-orange-600', active: true, delay: '2h après' },
  { id: 'inactive', label: 'Clients inactifs', desc: 'Relancer les clients sans activité depuis 7 jours', icon: Clock, color: 'bg-blue-100 text-blue-600', active: false, delay: '7 jours' },
  { id: 'promo', label: 'Promotion flash', desc: 'Envoyer une offre spéciale à vos meilleurs clients', icon: Zap, color: 'bg-purple-100 text-purple-600', active: false, delay: 'Manuel' },
]

export default function NotificationsPage() {
  const userName = Cookies.get('user_name') || 'Commerçant'

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Relances automatiques</h1>
          <p className="text-gray-500 text-sm mt-1">Configurez les messages automatiques de votre agent</p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 mb-8">
          <Bell size={18} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <div className="text-sm font-medium text-amber-800">Fonctionnalité Phase 2</div>
            <div className="text-sm text-amber-700 mt-0.5">Les relances automatiques sont en cours de développement. Voici un aperçu de ce qui sera disponible.</div>
          </div>
        </div>

        <div className="space-y-4">
          {RELANCE_TYPES.map(r => (
            <div key={r.id} className="card flex items-start gap-5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${r.color}`}>
                <r.icon size={18} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-semibold text-gray-900 text-sm">{r.label}</span>
                  <span className="badge badge-gray text-xs">{r.delay}</span>
                  {r.active && <span className="badge badge-green text-xs">Actif</span>}
                </div>
                <p className="text-sm text-gray-500">{r.desc}</p>
                <div className="mt-3">
                  <textarea rows={2} disabled
                    placeholder="Message de relance personnalisé... (bientôt disponible)"
                    className="resize-none bg-gray-50 text-gray-400 cursor-not-allowed text-xs" />
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-not-allowed opacity-50">
                <input type="checkbox" checked={r.active} disabled className="sr-only peer" />
                <div className="w-10 h-5 bg-gray-200 peer-checked:bg-green-500 rounded-full transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full peer-checked:translate-x-5 transition-transform" />
              </label>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
