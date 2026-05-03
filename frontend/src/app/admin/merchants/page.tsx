'use client'
import { useEffect, useState } from 'react'
import { adminAPI, downloadBlob } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Search, Eye, Ban, ChevronRight, Download, Plus, X, Loader } from 'lucide-react'
import Cookies from 'js-cookie'

function NewMerchantModal({ onClose, onCreated }: { onClose: () => void, onCreated: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({
    email: '', password: '', full_name: '', merchant_name: '',
    phone_number: '', country: 'TG', currency: 'XOF', plan: 'free',
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await adminAPI.createMerchant(form)
      toast.success('Commerçant créé')
      onCreated()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">Nouveau commerçant</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom complet</label>
              <input type="text" required value={form.full_name} onChange={e => set('full_name', e.target.value)} /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom boutique</label>
              <input type="text" required value={form.merchant_name} onChange={e => set('merchant_name', e.target.value)} /></div>
          </div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
            <input type="email" required value={form.email} onChange={e => set('email', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Mot de passe (8+ car.)</label>
            <input type="password" required minLength={8} value={form.password} onChange={e => set('password', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Téléphone</label>
            <input type="text" required value={form.phone_number} onChange={e => set('phone_number', e.target.value)} placeholder="+22890000000" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Pays</label>
              <input type="text" value={form.country} onChange={e => set('country', e.target.value)} /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Devise</label>
              <input type="text" value={form.currency} onChange={e => set('currency', e.target.value)} /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Plan</label>
              <select value={form.plan} onChange={e => set('plan', e.target.value)}>
                <option value="free">Free</option>
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading && <Loader size={14} className="animate-spin" />} Créer
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [showNew, setShowNew] = useState(false)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()

  const handleExport = async () => {
    try {
      const { data } = await adminAPI.exportMerchantsCSV()
      downloadBlob(data, 'merchants.csv')
      toast.success('Export téléchargé')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur d\'export')
    }
  }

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
      {showNew && <NewMerchantModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load() }} />}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Commerçants</h1>
            <p className="text-gray-500 text-sm mt-1">{total} commerçant(s) enregistré(s)</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
              <Download size={15} /> Exporter CSV
            </button>
            <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> Nouveau commerçant
            </button>
          </div>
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
