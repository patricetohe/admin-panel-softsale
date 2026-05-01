'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Search, Users, Phone, Tag } from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  useEffect(() => {
    setLoading(true)
    merchantAPI.getCustomers({ search })
      .then(r => { setCustomers(r.data.customers); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }, [search])

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Clients</h1>
          <p className="text-gray-500 text-sm mt-1">{total} client(s) enregistré(s)</p>
        </div>

        <div className="relative mb-6 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Rechercher par nom ou téléphone..." value={search}
            onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Client', 'Téléphone', 'Commandes', 'Total dépensé', 'Dernière activité', 'Tags'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : customers.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-12 text-center">
                  <Users size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucun client enregistré</p>
                  <p className="text-gray-300 text-xs mt-1">Les clients apparaîtront ici au fur et à mesure des conversations</p>
                </td></tr>
              ) : customers.map(c => (
                <tr key={c.id} className="table-row cursor-pointer" onClick={() => {}}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-semibold text-green-700">
                          {(c.name || c.phone).charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 text-sm">{c.name || 'Inconnu'}</div>
                        {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5 text-sm text-gray-600">
                      <Phone size={13} className="text-gray-400" /> {c.phone}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-700">{c.order_count}</td>
                  <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                    {c.total_spent > 0 ? `${fmt(c.total_spent)} FCFA` : '—'}
                  </td>
                  <td className="px-5 py-4 text-xs text-gray-400">
                    {c.last_seen ? formatDistanceToNow(new Date(c.last_seen), { addSuffix: true, locale: fr }) : '—'}
                  </td>
                  <td className="px-5 py-4">
                    {(c.tags || []).map((t: string, i: number) => (
                      <span key={i} className="badge badge-blue mr-1">{t}</span>
                    ))}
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
