'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import {
  Search, Users, Phone, X, ShoppingBag, MessageSquare,
  Plus, Edit2, Trash2, Loader,
} from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow, format } from 'date-fns'
import { fr } from 'date-fns/locale'

function CustomerFormModal({ customer, onClose, onSaved }:
  { customer?: any, onClose: () => void, onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({
    phone: customer?.phone || '', name: customer?.name || '',
    email: customer?.email || '', notes: customer?.notes || '',
    tags: (customer?.tags || []).join(', '),
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const payload: any = {
      name: form.name || undefined,
      email: form.email || undefined,
      notes: form.notes || undefined,
      tags: form.tags ? form.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : undefined,
    }
    try {
      if (customer) await merchantAPI.updateCustomer(customer.id, payload)
      else await merchantAPI.createCustomer({ phone: form.phone, ...payload })
      toast.success(customer ? 'Client mis à jour' : 'Client créé')
      onSaved()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">{customer ? 'Modifier le client' : 'Nouveau client'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Téléphone *</label>
            <input type="text" required value={form.phone} disabled={!!customer}
              className={customer ? 'bg-gray-50' : ''}
              onChange={e => set('phone', e.target.value)} placeholder="+22890000000" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Nom</label>
            <input type="text" value={form.name} onChange={e => set('name', e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Tags (séparés par des virgules)</label>
            <input type="text" value={form.tags} onChange={e => set('tags', e.target.value)} placeholder="VIP, fidele" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Notes</label>
            <textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} className="resize-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading && <Loader size={14} className="animate-spin" />} Sauvegarder
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CustomerDrawer({ id, onClose }: { id: string, onClose: () => void }) {
  const [data, setData] = useState<any>(null)
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  useEffect(() => {
    merchantAPI.getCustomer(id).then(r => setData(r.data))
  }, [id])

  return (
    <div className="fixed inset-0 bg-black/40 flex justify-end z-50">
      <div className="bg-white w-full max-w-md flex flex-col h-full shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 bg-white">
          <div>
            <div className="font-semibold text-gray-900">{data?.name || 'Client'}</div>
            <div className="text-xs text-gray-400">{data?.phone}</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        {!data ? <div className="text-center py-12 text-gray-400">Chargement...</div> : (
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-green-50 rounded-lg p-3">
                <div className="text-xs text-green-700">Total dépensé</div>
                <div className="font-semibold text-gray-900 mt-1">{fmt(data.total_spent || 0)} FCFA</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-xs text-blue-700">Commandes</div>
                <div className="font-semibold text-gray-900 mt-1">{data.order_count}</div>
              </div>
            </div>
            {data.email && (
              <div>
                <div className="text-xs text-gray-500 mb-1">Email</div>
                <div className="text-sm text-gray-900">{data.email}</div>
              </div>
            )}
            <div>
              <div className="text-xs text-gray-500 mb-1">Inscrit le</div>
              <div className="text-sm text-gray-900">
                {data.created_at ? format(new Date(data.created_at), 'PPP', { locale: fr }) : '—'}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                <ShoppingBag size={14} /> Dernières commandes
              </div>
              {(data.recent_orders || []).length === 0 ? (
                <p className="text-xs text-gray-400">Aucune commande</p>
              ) : (
                <div className="space-y-2">
                  {data.recent_orders.map((o: any) => (
                    <div key={o.id} className="flex justify-between text-sm bg-gray-50 rounded p-2.5">
                      <span className="text-gray-700">#{o.id.slice(0, 6)} — {o.status}</span>
                      <span className="font-medium">{fmt(o.total)} FCFA</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                <MessageSquare size={14} /> Conversations récentes
              </div>
              {(data.recent_conversations || []).length === 0 ? (
                <p className="text-xs text-gray-400">Aucune conversation</p>
              ) : (
                <div className="space-y-2">
                  {data.recent_conversations.map((c: any) => (
                    <div key={c.id} className="flex justify-between text-sm bg-gray-50 rounded p-2.5">
                      <span className="text-gray-700">{c.message_count} messages — {c.status}</span>
                      <span className="text-xs text-gray-400">
                        {c.last_message_at ? formatDistanceToNow(new Date(c.last_message_at), { addSuffix: true, locale: fr }) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<any | 'new' | null>(null)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const toast = useToast()

  const handleDelete = async (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation()
    if (!confirm(`Supprimer ${name || 'ce client'} ?`)) return
    try {
      await merchantAPI.deleteCustomer(id)
      toast.success('Client supprimé')
      // recharge
      const { data } = await merchantAPI.getCustomers({ search })
      setCustomers(data.customers); setTotal(data.total)
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Erreur') }
  }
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
      {selectedId && <CustomerDrawer id={selectedId} onClose={() => setSelectedId(null)} />}
      {editing && (
        <CustomerFormModal
          customer={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            const { data } = await merchantAPI.getCustomers({ search })
            setCustomers(data.customers); setTotal(data.total)
          }}
        />
      )}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Clients</h1>
            <p className="text-gray-500 text-sm mt-1">{total} client(s) enregistré(s)</p>
          </div>
          <button onClick={() => setEditing('new')} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Nouveau client
          </button>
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
                {['Client', 'Téléphone', 'Commandes', 'Total dépensé', 'Dernière activité', 'Tags', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => (
                <tr key={i}><td colSpan={7} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : customers.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center">
                  <Users size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucun client enregistré</p>
                  <p className="text-gray-300 text-xs mt-1">Les clients apparaîtront ici au fur et à mesure des conversations</p>
                </td></tr>
              ) : customers.map(c => (
                <tr key={c.id} className="table-row cursor-pointer" onClick={() => setSelectedId(c.id)}>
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
                  <td className="px-5 py-4" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditing(c)} title="Modifier"
                        className="text-gray-400 hover:text-blue-500"><Edit2 size={14} /></button>
                      <button onClick={(e) => handleDelete(e, c.id, c.name)} title="Supprimer"
                        className="text-gray-400 hover:text-red-500"><Trash2 size={14} /></button>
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
