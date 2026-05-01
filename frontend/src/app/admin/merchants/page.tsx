'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Search, Eye, Ban, Trash2, ChevronRight } from 'lucide-react'
import Cookies from 'js-cookie'

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const userName = Cookies.get('user_name') || 'Admin'

  const load = async () => {
    setLoading(true)
    const { data } = await adminAPI.getMerchants({ search, status: statusFilter || undefined })
    setMerchants(data.merchants)
    setTotal(data.total)
    setLoading(false)
  }

  useEffect(() => { load() }, [search, statusFilter])

  const handleStatus = async (id: string, status: string) => {
    await adminAPI.updateMerchantStatus(id, status)
    load()
  }

  const statusBadge: Record<string, string> = {
    active: 'badge-green', trial: 'badge-blue', suspended: 'badge-red', cancelled: 'badge-gray'
  }
  const planBadge: Record<string, string> = {
    free: 'badge-gray', starter: 'badge-blue', pro: 'badge-green', enterprise: 'badge-yellow'
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Commerçants</h1>
          <p className="text-gray-500 text-sm mt-1">{total} commerçant(s) enregistré(s)</p>
        </div>

        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-40">
            <option value="">Tous les statuts</option>
            <option value="active">Actif</option>
            <option value="trial">Essai</option>
            <option value="suspended">Suspendu</option>
          </select>
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Commerçant', 'Plan', 'Statut', 'Produits', 'Commandes', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : merchants.map(m => (
                <tr key={m.id} className="table-row">
                  <td className="px-5 py-4">
                    <div className="font-medium text-gray-900 text-sm">{m.name}</div>
                    <div className="text-xs text-gray-400">{m.phone}</div>
                  </td>
                  <td className="px-5 py-4"><span className={`badge ${planBadge[m.plan] || 'badge-gray'}`}>{m.plan}</span></td>
                  <td className="px-5 py-4"><span className={`badge ${statusBadge[m.status] || 'badge-gray'}`}>{m.status}</span></td>
                  <td className="px-5 py-4 text-sm text-gray-600">{m.products_count}</td>
                  <td className="px-5 py-4 text-sm text-gray-600">{m.orders_count}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => window.location.href = `/admin/merchants/${m.id}`}
                        className="text-gray-400 hover:text-blue-500"><Eye size={15} /></button>
                      {m.status === 'active'
                        ? <button onClick={() => handleStatus(m.id, 'suspended')} className="text-gray-400 hover:text-red-500"><Ban size={15} /></button>
                        : <button onClick={() => handleStatus(m.id, 'active')} className="text-gray-400 hover:text-green-500"><ChevronRight size={15} /></button>
                      }
                    </div>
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
