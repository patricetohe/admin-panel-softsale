'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { ShoppingCart, Clock } from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

const STATUS_COLORS: Record<string, string> = {
  pending: 'badge-yellow', paid: 'badge-blue', processing: 'badge-blue',
  delivered: 'badge-green', cancelled: 'badge-red', refunded: 'badge-gray'
}
const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente', paid: 'Payé', processing: 'En cours',
  delivered: 'Livré', cancelled: 'Annulé', refunded: 'Remboursé'
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const userName = Cookies.get('user_name') || 'Commerçant'
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  const load = () => {
    setLoading(true)
    merchantAPI.getOrders({ status: filter || undefined })
      .then(r => { setOrders(r.data.orders); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [filter])

  const handleStatus = async (id: string, status: string) => {
    await merchantAPI.updateOrderStatus(id, status)
    load()
  }

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Commandes</h1>
          <p className="text-gray-500 text-sm mt-1">{total} commande(s)</p>
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          {[['', 'Toutes'], ['pending', 'En attente'], ['paid', 'Payées'], ['delivered', 'Livrées'], ['cancelled', 'Annulées']].map(([val, label]) => (
            <button key={val} onClick={() => setFilter(val)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === val ? 'bg-green-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Commande', 'Client', 'Articles', 'Total', 'Paiement', 'Statut', 'Date', 'Action'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={8} className="px-4 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : orders.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center">
                  <ShoppingCart size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucune commande trouvée</p>
                </td></tr>
              ) : orders.map(o => (
                <tr key={o.id} className="table-row">
                  <td className="px-4 py-3 text-xs font-mono text-gray-400">#{o.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-gray-900">{o.customer_name || 'Inconnu'}</div>
                    <div className="text-xs text-gray-400">{o.customer_phone}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{o.items_count} article(s)</td>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900">{fmt(o.total)} FCFA</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${o.payment_status === 'success' ? 'badge-green' : o.payment_status === 'failed' ? 'badge-red' : 'badge-yellow'}`}>
                      {o.payment_status === 'success' ? 'Payé' : o.payment_status === 'failed' ? 'Échoué' : 'En attente'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${STATUS_COLORS[o.status] || 'badge-gray'}`}>{STATUS_LABELS[o.status] || o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {formatDistanceToNow(new Date(o.created_at), { addSuffix: true, locale: fr })}
                  </td>
                  <td className="px-4 py-3">
                    <select value={o.status} onChange={e => handleStatus(o.id, e.target.value)}
                      className="text-xs py-1 px-2 border border-gray-200 rounded-lg w-28">
                      {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}
